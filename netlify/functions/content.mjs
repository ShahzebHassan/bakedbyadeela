import { getStore } from '@netlify/blobs';
import handler from '../../studio-core/handler.mjs';

export default req => handler(req,getStore({name:'bakery-content',consistency:'strong'}),process.env.STUDIO_KEY_SHA256);
export const config = { path: '/api/content' };
