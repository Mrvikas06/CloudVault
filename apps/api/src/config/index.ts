import { env } from './env.js';

export const config = {
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  corsOrigin: env.CORS_ORIGIN,
  db: {
    url: env.DATABASE_URL,
  },
  redis: {
    url: env.REDIS_URL,
  },
  s3: {
    endpoint: env.S3_ENDPOINT,
    publicEndpoint: env.S3_PUBLIC_ENDPOINT ?? env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKey: env.S3_ACCESS_KEY,
    secretKey: env.S3_SECRET_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  },
  auth: {
    jwtSecret: env.JWT_SECRET,
    accessTokenTtl: env.JWT_ACCESS_TTL,
    refreshTokenTtlDays: env.JWT_REFRESH_TTL_DAYS,
    bcryptRounds: env.NODE_ENV === 'test' ? 4 : env.BCRYPT_ROUNDS,
    refreshCookieName: 'cv_refresh_token',
    cookieSecure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
  },
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
  },
  worker: {
    embedded: env.RUN_EMBEDDED_WORKER,
  },
  clamav: {
    host: env.CLAMAV_HOST,
    port: env.CLAMAV_PORT,
  },
  email: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.SMTP_FROM,
    appBaseUrl: env.APP_BASE_URL,
  },
  storage: {
    driver: env.STORAGE_DRIVER,
    localDir: env.STORAGE_LOCAL_DIR,
  },
} as const;
