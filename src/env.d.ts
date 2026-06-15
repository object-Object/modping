declare global {
  namespace NodeJS {
    interface ProcessEnv {
      BOT_ID: string;
      BOT_PUBLIC_KEY: string;
      BOT_TOKEN: string;
    }
  }
}

export {};
