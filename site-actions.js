import { directoryActionDefinitions } from "./directory-state.js";

export function registerActions(actions) {
  for (const definition of directoryActionDefinitions()) {
    actions.register(definition);
  }
}
