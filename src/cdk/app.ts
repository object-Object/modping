import { App } from "aws-cdk-lib";

import { ModPingStack } from "./stack.js";

const app = new App();
new ModPingStack(app, "ModPingStack");
