declare namespace Cloudflare {
  interface Env {
    CLUB_ADMIN_EMAIL?: string;
    CLUB_MEMBER_IDS?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
