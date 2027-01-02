import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

export interface AccountRecord {
  id: string;
  email: string;
  passwordHash: string;
  roles: ApiTypes.AccountRole[];
}

export interface SessionAccountRecord extends AccountRecord {
  transliteration: ApiTypes.Transliteration;
}

export interface CreateAccountInput {
  id: string;
  email: string;
  passwordHash: string;
}

export interface CreateSessionInput {
  id: string;
  accountId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface AccountSettingsRecord {
  hardMode: boolean;
  syllableHighlighting: boolean;
  transliteration: ApiTypes.Transliteration;
  wordByWordTranslation: boolean;
}

export interface UpdateAccountSettingsInput extends Partial<AccountSettingsRecord> {
  accountId: string;
}

export interface AccountRepository {
  createAccount(input: CreateAccountInput): Promise<AccountRecord>;
  findAccountByEmail(email: string): Promise<AccountRecord | undefined>;
  findAccountBySessionTokenHash(tokenHash: string, now: Date): Promise<SessionAccountRecord | undefined>;
  getAccountSettings(accountId: string): Promise<AccountSettingsRecord>;
  updateAccountSettings(input: UpdateAccountSettingsInput): Promise<AccountSettingsRecord>;
  createSession(input: CreateSessionInput): Promise<void>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
}

export class EmailAlreadyRegisteredError extends Error {
  constructor(email: string) {
    super(`Email is already registered: ${email}`);
    this.name = "EmailAlreadyRegisteredError";
  }
}

export const ACCOUNT_REPOSITORY = Symbol("ACCOUNT_REPOSITORY");
