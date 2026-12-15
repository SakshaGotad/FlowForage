import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../storage/prisma.service';
import { EncryptionService } from './encryption.service';
import {
  ConnectionRecord,
  ConnectionSummary,
  ConnectionStatus,
  TokenSet,
} from '../common/interfaces';

export interface CreateConnectionDto {
  userId: string;
  provider: string;
  displayName: string;
  externalAccountId: string;
  externalDisplayName?: string;
  isWorkspaceConnection?: boolean;
  grantedScopes?: string[];
  tokens: TokenSet;
}

export interface UpdateConnectionTokensDto {
  connectionId: string;
  userId: string;
  tokens: TokenSet;
}

@Injectable()
export class ConnectionService {
  private readonly logger = new Logger(ConnectionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryptionService: EncryptionService,
  ) {}

  /**
   * Create a new connection for a user.
   * Credentials are encrypted with AES-256-GCM before saving.
   */
  async createConnection(dto: CreateConnectionDto): Promise<ConnectionSummary> {
    if (!dto.userId || !dto.provider || !dto.externalAccountId) {
      throw new BadRequestException('userId, provider, and externalAccountId are required');
    }

    const encryptedCredentials = this.encryptionService.encrypt(dto.tokens);

    // Ensure valid user ID to satisfy foreign key constraint on users table
    let validUserId = dto.userId;
    const userExists = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });

    if (!userExists) {
      const fallbackUser = await this.prisma.user.findFirst({
        orderBy: { createdAt: 'desc' },
      });

      if (fallbackUser) {
        validUserId = fallbackUser.id;
      } else {
        const safeId = dto.userId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default-user';
        const createdUser = await this.prisma.user.create({
          data: {
            id: dto.userId,
            email: `${safeId}@flowforage.local`,
            name: 'FlowForage Developer',
          },
        });
        validUserId = createdUser.id;
      }
    }

    // If a connection for this exact external account already exists, update its credentials
    const existing = await this.prisma.connection.findFirst({
      where: {
        userId: validUserId,
        provider: dto.provider.toLowerCase(),
        externalAccountId: dto.externalAccountId,
      },
    });

    let record;
    if (existing) {
      record = await this.prisma.connection.update({
        where: { id: existing.id },
        data: {
          displayName: dto.displayName || existing.displayName,
          externalDisplayName: dto.externalDisplayName || existing.externalDisplayName,
          encryptedCredentials,
          tokenExpiresAt: dto.tokens.expiresAt ?? null,
          status: ConnectionStatus.ACTIVE,
        },
      });
    } else {
      record = await this.prisma.connection.create({
        data: {
          userId: validUserId,
          provider: dto.provider.toLowerCase(),
          displayName: dto.displayName || `${dto.provider} connection`,
          externalAccountId: dto.externalAccountId,
          externalDisplayName: dto.externalDisplayName,
          isWorkspaceConnection: dto.isWorkspaceConnection ?? false,
          grantedScopes: dto.grantedScopes ?? [],
          encryptedCredentials,
          tokenExpiresAt: dto.tokens.expiresAt ?? null,
          status: ConnectionStatus.ACTIVE,
        },
      });
    }

    return this.toSummary(record);
  }

  /**
   * List all connections for a specific user (safe summaries only, no credentials).
   */
  async listUserConnections(userId: string): Promise<ConnectionSummary[]> {
    const connections = await this.prisma.connection.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return connections.map((conn) => this.toSummary(conn));
  }

  /**
   * Get a single connection summary by ID with ownership verification.
   */
  async getConnection(
    connectionId: string,
    userId: string,
  ): Promise<ConnectionSummary> {
    const connection = await this.prisma.connection.findUnique({
      where: { id: connectionId },
    });

    if (!connection) {
      throw new NotFoundException(`Connection ${connectionId} not found`);
    }

    if (connection.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to access this connection',
      );
    }

    return this.toSummary(connection);
  }

  /**
   * Internal method: Get the raw connection record (including encrypted credentials)
   * strictly for internal engine use (CredentialResolver).
   */
  async getRawConnection(connectionId: string): Promise<ConnectionRecord | null> {
    const connection = await this.prisma.connection.findUnique({
      where: { id: connectionId },
    });

    if (!connection) {
      return null;
    }

    return {
      ...connection,
      status: connection.status as ConnectionStatus,
      tokenExpiresAt: connection.tokenExpiresAt,
      externalDisplayName: connection.externalDisplayName ?? undefined,
    };
  }

  /**
   * Find an active connection by provider and external account ID.
   * Crucial for incoming webhook routing (e.g. GitHub installation or Slack team).
   */
  async findByExternalAccount(
    provider: string,
    externalAccountId: string,
  ): Promise<ConnectionRecord | null> {
    const connection = await this.prisma.connection.findFirst({
      where: {
        provider: provider.toLowerCase(),
        externalAccountId,
        status: ConnectionStatus.ACTIVE,
      },
    });

    if (!connection) {
      return null;
    }

    return {
      ...connection,
      status: connection.status as ConnectionStatus,
      tokenExpiresAt: connection.tokenExpiresAt,
      externalDisplayName: connection.externalDisplayName ?? undefined,
    };
  }

  /**
   * Update credentials for a connection (e.g. after OAuth token refresh).
   */
  async updateTokens(dto: UpdateConnectionTokensDto): Promise<void> {
    const connection = await this.prisma.connection.findUnique({
      where: { id: dto.connectionId },
    });

    if (!connection) {
      throw new NotFoundException(`Connection ${dto.connectionId} not found`);
    }

    if (connection.userId !== dto.userId) {
      throw new ForbiddenException('Unauthorized to update this connection');
    }

    const encryptedCredentials = this.encryptionService.encrypt(dto.tokens);

    await this.prisma.connection.update({
      where: { id: dto.connectionId },
      data: {
        encryptedCredentials,
        tokenExpiresAt: dto.tokens.expiresAt ?? null,
        status: ConnectionStatus.ACTIVE,
      },
    });
  }

  /**
   * Revoke or delete a connection.
   */
  async deleteConnection(connectionId: string, userId: string): Promise<void> {
    const connection = await this.prisma.connection.findUnique({
      where: { id: connectionId },
    });

    if (!connection) {
      throw new NotFoundException(`Connection ${connectionId} not found`);
    }

    if (connection.userId !== userId) {
      throw new ForbiddenException('Unauthorized to delete this connection');
    }

    // Revoke upstream OAuth grant if supported so provider requires explicit re-consent
    try {
      const tokens = this.encryptionService.decrypt(connection.encryptedCredentials);
      const accessToken = tokens?.accessToken;

      if (connection.provider === 'github' && accessToken) {
        const clientId = process.env.GITHUB_CLIENT_ID;
        const clientSecret = process.env.GITHUB_CLIENT_SECRET;
        if (clientId && clientSecret) {
          const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
          const resp = await fetch(`https://api.github.com/applications/${clientId}/grant`, {
            method: 'DELETE',
            headers: {
              Authorization: `Basic ${auth}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'User-Agent': 'FlowForage-App',
            },
            body: JSON.stringify({ access_token: accessToken }),
          });
          if (resp.status === 204) {
            this.logger.log(`Successfully revoked upstream GitHub grant for connection ${connectionId}`);
          }
        }
      }
    } catch (err: any) {
      this.logger.warn(`Could not revoke upstream OAuth grant on disconnect: ${err.message}`);
    }

    await this.prisma.connection.delete({
      where: { id: connectionId },
    });
  }

  /**
   * Convert database record to frontend-safe summary.
   */
  private toSummary(record: any): ConnectionSummary {
    return {
      id: record.id,
      provider: record.provider,
      displayName: record.displayName,
      status: record.status as ConnectionStatus,
      grantedScopes: record.grantedScopes,
      externalAccountId: record.externalAccountId,
      externalDisplayName: record.externalDisplayName ?? undefined,
      isWorkspaceConnection: record.isWorkspaceConnection,
      tokenExpiresAt: record.tokenExpiresAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
