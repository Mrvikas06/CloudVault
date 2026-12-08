import { S3Client } from '@aws-sdk/client-s3';
import { config } from '../../config/index.js';

function buildS3Client(endpoint: string): S3Client {
  return new S3Client({
    endpoint,
    region: config.s3.region,
    forcePathStyle: config.s3.forcePathStyle,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: config.s3.accessKey,
      secretAccessKey: config.s3.secretKey,
    },
  });
}

export const s3Client = buildS3Client(config.s3.endpoint);
export const s3PresignClient =
  config.s3.publicEndpoint === config.s3.endpoint
    ? s3Client
    : buildS3Client(config.s3.publicEndpoint);
