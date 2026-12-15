import bcrypt from "bcryptjs";

const COST = 12;

export const hashPassword = (password: string) => bcrypt.hash(password, COST);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

let dummy: string | null = null;
/** A real hash to compare against when an account doesn't exist, so response time doesn't reveal which emails are registered. */
export function dummyHash() {
  dummy ??= bcrypt.hashSync("not-a-real-password", COST);
  return dummy;
}
