import { NAME } from "./constants.ts";
import { greet } from "./greet.ts";

const message = greet(NAME);
console.log(message);
