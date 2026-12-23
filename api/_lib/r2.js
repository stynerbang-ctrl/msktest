// Cloudflare R2 연결 공통 파일 (R2는 AWS S3와 같은 방식으로 사용합니다)
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

let client;

function getClient() {
  if (!client) {
    const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT } = process.env;
    if (!R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || (!R2_ACCOUNT_ID && !R2_ENDPOINT)) {
      throw new Error('R2 환경 변수(R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET)가 설정되지 않았습니다.');
    }
    client = new S3Client({
      region: 'auto',
      // R2_ENDPOINT 는 테스트용(보통 비워 둠)
      endpoint: R2_ENDPOINT || `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      forcePathStyle: Boolean(R2_ENDPOINT),
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
      // 최신 AWS SDK가 기본으로 붙이는 체크섬을 끄지 않으면 브라우저 업로드가 실패합니다.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED'
    });
  }
  return client;
}

function bucket() {
  const name = process.env.R2_BUCKET;
  if (!name) throw new Error('R2_BUCKET 환경 변수가 설정되지 않았습니다.');
  return name;
}

// 브라우저가 R2에 바로 올릴 수 있는 임시 업로드 주소 (기본 10분)
export function createUploadUrl(key, contentType, expiresIn = 600) {
  return getSignedUrl(
    getClient(),
    new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }),
    { expiresIn }
  );
}

// 사진을 볼 수 있는 임시 주소 (기본 1시간)
export function createViewUrl(key, expiresIn = 3600) {
  return getSignedUrl(getClient(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn });
}

// 내려받기 전용 임시 주소 (기본 5분). 브라우저가 열면 바로 파일로 저장됩니다.
export function createDownloadUrl(key, fileName, expiresIn = 300) {
  const ascii = fileName.replace(/[^A-Za-z0-9._-]/g, '_');
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      // 한글 파일 이름도 깨지지 않게 두 가지 방식으로 적어 줍니다.
      ResponseContentDisposition: `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    }),
    { expiresIn }
  );
}

// 파일이 실제로 올라왔는지 확인 (없으면 null)
export async function getObjectInfo(key) {
  try {
    const head = await getClient().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { size: head.ContentLength, contentType: head.ContentType };
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) return null;
    throw error;
  }
}

export function deleteObject(key) {
  return getClient().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
