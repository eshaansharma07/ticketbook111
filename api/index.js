import serverless from "serverless-http";
import { createApp } from "../src/app.js";
import { assertConfig } from "../src/config.js";

assertConfig();

const app = createApp();

export default serverless(app);
