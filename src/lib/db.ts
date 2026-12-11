import { PrismaClient, type Prisma } from "@prisma/client";
import { withAccelerate } from "@prisma/extension-accelerate";

function createClient() {
    const previewUrl = process.env.VERCEL_ENV === "preview"
        ? process.env.GDQUIZ_PREVIEW_DATABASE_URL || "postgresql://disabled:disabled@127.0.0.1:1/disabled?connect_timeout=1"
        : undefined;
    const options: Prisma.PrismaClientOptions = previewUrl ? { datasourceUrl: previewUrl } : {};
    return new PrismaClient(options).$extends(withAccelerate());
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };
const prisma = globalForPrisma.prisma ?? createClient();
export default prisma;

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
