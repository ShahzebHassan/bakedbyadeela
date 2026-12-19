// Cloudflare Pages Functions. Bind a private R2 bucket as CONTENT and enable nodejs_compat.
import handler from '../../studio-core/handler.mjs';

export function onRequest({request,env}) {
  const bucket=env.CONTENT;
  const store={
    async getWithMetadata(key){
      const obj=await bucket.get(key);
      return obj && {data:await obj.json(),etag:obj.etag};
    },
    async get(key){
      const obj=await bucket.get(key);
      return obj?.arrayBuffer();
    },
    async set(key,bytes){
      // Photo URLs are derived from the hash of the bytes.
      return bucket.put(key,bytes);
    },
    async setJSON(key,data,conditions){
      const onlyIf=conditions.onlyIfNew?new Headers({'If-None-Match':'*'}):{etagMatches:conditions.onlyIfMatch};
      const result=await bucket.put(key,JSON.stringify(data),{onlyIf});
      return {modified:!!result};
    }
  };
  return handler(request,store,env.STUDIO_KEY_SHA256);
}
