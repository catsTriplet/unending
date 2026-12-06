import { registerPlugin } from "@capacitor/core";

const ExpiryText = registerPlugin<{ recognize(options: { uri: string }): Promise<{ text: string }> }>("ExpiryText");

export async function recognizePhoto(uri: string): Promise<string> {
  return (await ExpiryText.recognize({ uri })).text;
}
