import { createMemoryRepository } from "@/server/db/memory";
import { serviceSuite } from "../shared/service-suite";

serviceSuite("mémoire", async () => createMemoryRepository());
