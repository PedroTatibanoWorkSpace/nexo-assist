import { stampPrompt } from "../prompts/prompt-version";
import { responderInstructions } from "../prompts/responder-prompt";

export const responderPromptVersion = stampPrompt("responder", responderInstructions);
