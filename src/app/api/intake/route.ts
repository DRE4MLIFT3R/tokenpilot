import { handleIntake } from "../../../lib/ai/cloud-handler";
export async function POST(request: Request) {
  return handleIntake(request);
}
