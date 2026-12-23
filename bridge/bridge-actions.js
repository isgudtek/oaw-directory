import { directoryActionDefinitions } from "../directory-state.js";

export function registerActions(actions) {
  for (const definition of directoryActionDefinitions({ availability: "bridge", callerOrigins: ["*"] })) {
    actions.register(definition);
  }
}
