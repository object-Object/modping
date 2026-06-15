import { App } from "aws-cdk-lib";
import "dotenv/config";

import { ModPingStack } from "./stack.js";

const app = new App();
new ModPingStack(app, "dev");
new ModPingStack(app, "prod");
