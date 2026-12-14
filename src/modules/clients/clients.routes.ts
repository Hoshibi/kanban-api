// src/modules/clients/clients.routes.ts
import { generateRouter } from "@/config/createRoute.js";
import { clientsContracts } from "./clients.contract.js";

export const clientsRoutes = generateRouter(clientsContracts);
