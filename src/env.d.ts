declare global {
  interface LambdaEnv {
    BOT_PUBLIC_KEY: string;
    BOT_TOKEN: string;
    CHANNEL_ID: string;
    GUILD_ID: string;
    MOD_ROLE_ID: string;
  }

  namespace NodeJS {
    interface ProcessEnv extends LambdaEnv {
      BOT_ID: string;
    }
  }
}

export {};
