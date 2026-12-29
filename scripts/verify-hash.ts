import "dotenv/config";
import bcrypt from "bcryptjs";

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjIsImVtYWlsIjoidGVzdGVAZXhlbXBsby5jb20iLCJyb2xlIjoiYWR2aXNvciIsImlhdCI6MTc5NzQ2NzY2MSwiZXhwIjoxNzk4MDcyNDYxfQ.13z336rgxoiDUy-6qPZb-2SYO8UE7SdtEI3kd5FTTzY";

const hashInDb = "$2b$12$cdBthg2YsZkKrXovLEQ49u6zlJmDMtajsDwjN71BkKzu3HpJLbZXS";

async function main() {
  const computedHash = await bcrypt.hash(token, 12);
  console.log("Computed hash:", computedHash);
  console.log("DB hash:", hashInDb);

  const matches = await bcrypt.compare(token, hashInDb);
  console.log("Matches:", matches);
}

main().catch(console.error);