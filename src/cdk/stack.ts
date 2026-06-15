import { Stack, type StackProps } from "aws-cdk-lib";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import type { Construct } from "constructs";
import { resolve } from "path";

export interface ModPingStackProps extends StackProps {}

export class ModPingStack extends Stack {
  constructor(scope: Construct, id: string, props?: ModPingStackProps) {
    super(scope, id, props);

    new NodejsFunction(this, "function", {
      entry: resolve(import.meta.dirname, "../lambda/index.ts"),
      runtime: Runtime.NODEJS_24_X,
      bundling: {
        minify: true,
      },
    });
  }
}
