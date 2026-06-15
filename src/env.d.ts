declare global {
  namespace NodeJS {
    interface ProcessEnv {
      BOT_ID: string;
      BOT_PUBLIC_KEY: string;
      BOT_TOKEN: string;
      GUILD_ID: string;
      MOD_ROLE_ID: string;
      WEBHOOK_URL: string;
    }
  }
}

export {};
