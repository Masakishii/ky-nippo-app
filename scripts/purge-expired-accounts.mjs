import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const ARCHIVE_DIR = process.env.ARCHIVE_DIR || "/home/ubuntu/ky-nippo-archives";
const UPLOADS_DIR = path.resolve(process.cwd(), "public/uploads");

fs.mkdirSync(ARCHIVE_DIR, { recursive: true });

function saveArchive(prefix, id, data) {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const workDir = path.join(ARCHIVE_DIR, `_tmp_${prefix}_${id}_${stamp}`);
  const archivePath = path.join(ARCHIVE_DIR, `${prefix}_${id}_${stamp}.tar.gz`);

  fs.mkdirSync(workDir, { recursive: true });
  fs.writeFileSync(path.join(workDir, "db_export.json"), JSON.stringify(data, null, 2), "utf8");

  // JSON内に含まれる /uploads/... 形式のファイルパスを抽出してバックアップに含める
  const jsonText = JSON.stringify(data);
  const uploadMatches = [...new Set(jsonText.match(/\/uploads\/[^"\\\s]+/g) || [])];
  const copiedFiles = [];

  for (const rel of uploadMatches) {
    const src = path.join(process.cwd(), "public", rel);
    if (fs.existsSync(src) && fs.statSync(src).isFile()) {
      const dest = path.join(workDir, "files", path.basename(src));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
      copiedFiles.push(src);
    }
  }

  // tar.gz に圧縮
  execFileSync("tar", ["-czf", archivePath, "-C", workDir, "."]);
  fs.rmSync(workDir, { recursive: true, force: true });

  // バックアップファイルの存在とサイズを検証
  if (!fs.existsSync(archivePath) || fs.statSync(archivePath).size === 0) {
    throw new Error(`Archive verification failed: ${archivePath}`);
  }

  return { archivePath, copiedFiles };
}

async function purgeExpiredUsers(now) {
  const users = await prisma.user.findMany({
    where: { purgeAt: { lte: now } },
    include: { records: true, templates: true, sites: true, members: true },
  });

  for (const user of users) {
    const { archivePath, copiedFiles } = saveArchive("user", user.id, user);
    // User削除（onDelete: Cascade の関連データも連鎖削除）
    await prisma.user.delete({ where: { id: user.id } });
    for (const filePath of copiedFiles) {
      if (filePath.startsWith(UPLOADS_DIR) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    console.log(`[PURGED USER] ${user.id} -> ${archivePath}`);
  }
}

async function purgeExpiredOrganizations(now) {
  const orgs = await prisma.organization.findMany({
    where: { purgeAt: { lte: now } },
  });

  for (const org of orgs) {
    const orgId = org.id;
    const bundle = {
      organization: org,
      orgMembers: await prisma.orgMember.findMany({ where: { organizationId: orgId } }),
      orgSites: await prisma.orgSite.findMany({ where: { organizationId: orgId } }),
      orgBranches: await prisma.orgBranch.findMany({ where: { organizationId: orgId } }),
      customReportTemplates: await prisma.customReportTemplate.findMany({ where: { organizationId: orgId } }),
      boardLanes: await prisma.boardLane.findMany({ where: { organizationId: orgId } }),
      boardCards: await prisma.boardCard.findMany({ where: { organizationId: orgId } }),
      boardResources: await prisma.boardResource.findMany({ where: { organizationId: orgId } }),
      dailyPayReceipts: await prisma.dailyPayReceipt.findMany({ where: { organizationId: orgId } }),
      attendanceStamps: await prisma.attendanceStamp.findMany({ where: { organizationId: orgId } }),
      depositDebtLedgers: await prisma.depositDebtLedger.findMany({ where: { organizationId: orgId } }),
      auditLogs: await prisma.auditLog.findMany({ where: { organizationId: orgId } }),
    };

    const { archivePath, copiedFiles } = saveArchive("org", orgId, bundle);

    await prisma.$transaction([
      prisma.orgMember.deleteMany({ where: { organizationId: orgId } }),
      prisma.orgSite.deleteMany({ where: { organizationId: orgId } }),
      prisma.orgBranch.deleteMany({ where: { organizationId: orgId } }),
      prisma.customReportTemplate.deleteMany({ where: { organizationId: orgId } }),
      prisma.boardLane.deleteMany({ where: { organizationId: orgId } }),
      prisma.boardCard.deleteMany({ where: { organizationId: orgId } }),
      prisma.boardResource.deleteMany({ where: { organizationId: orgId } }),
      prisma.dailyPayReceipt.deleteMany({ where: { organizationId: orgId } }),
      prisma.attendanceStamp.deleteMany({ where: { organizationId: orgId } }),
      prisma.depositDebtLedger.deleteMany({ where: { organizationId: orgId } }),
      prisma.auditLog.deleteMany({ where: { organizationId: orgId } }),
      prisma.organization.delete({ where: { id: orgId } }),
    ]);

    for (const filePath of copiedFiles) {
      if (filePath.startsWith(UPLOADS_DIR) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    console.log(`[PURGED ORG] ${orgId} -> ${archivePath}`);
  }
}

async function main() {
  const now = new Date();
  await purgeExpiredUsers(now);
  await purgeExpiredOrganizations(now);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
