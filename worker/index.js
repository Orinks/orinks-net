// The Worker's entry: the site itself (vinext), plus the Durable Object
// classes it binds to (cloudflare.config.ts). Studio Bridge answers first:
// it holds WebSockets, which the site's own routing cannot.
import site from "vinext/server/fetch-handler";
import { handleStudioBridge } from "../lib/studio-bridge/route";

export { GameRooms } from "../lib/games/rooms-object.js";
export { StudioBridge } from "../lib/studio-bridge/bridge-object.js";

const worker = {
  ...site,
  async fetch(request, env, ctx) {
    return (await handleStudioBridge(request, env)) ?? site.fetch(request, env, ctx);
  },
};
export default worker;
