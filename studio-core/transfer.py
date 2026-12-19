"""Export the current published content or restore it to an empty editor."""
import argparse, getpass, hashlib, json, re, zipfile
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit

class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None

client = build_opener(NoRedirects)

def transfer(mode, origin, archive):
    parts=urlsplit(origin)
    if parts.scheme!='https' or not parts.hostname or parts.path.strip('/') or parts.query or parts.fragment or parts.username:
        raise ValueError('Supply the HTTPS site origin only')
    api=origin.rstrip('/')+'/api/content?'
    def call(query,body=None):
        headers={}
        if body is not None:
            headers={'Authorization':'Bearer '+password,'Content-Type':'image/jpeg' if isinstance(body,bytes) else 'application/json'}
            if not isinstance(body,bytes):
                body=json.dumps(body).encode()
        with client.open(Request(api+query,body,headers),timeout=60) as res:
            data=res.read()
            return data if query.startswith('action=image') else json.loads(data)
    if mode=='export':
        pages={}
        for path in (Path(__file__).resolve().parents[1]/'dist').glob('*.html'):
            page=call('page='+path.stem)
            if page['fields']:
                pages[path.stem]=page['fields']
        with zipfile.ZipFile(archive,'x') as z:
            images={v for fields in pages.values() for k,v in fields.items() if k.startswith('photo-')}
            for id in images:
                data=call('action=image&id='+id)
                if hashlib.sha256(data).hexdigest()!=id:
                    raise ValueError('Incorrect photo checksum')
                z.writestr(id+'.jpg',data)
            z.writestr('published.json',json.dumps(pages))
    else:
        password=getpass.getpass('Editor password for '+origin+': ')
        call('action=login',{})
        with zipfile.ZipFile(archive) as z:
            pages=json.loads(z.read('published.json'))
            for name,fields in pages.items():
                if not re.fullmatch('[a-z][a-z0-9-]*',name):
                    raise ValueError('Invalid page name')
                current=call('page='+name)
                if current['fields']==fields:
                    continue
                if current['revision']:
                    raise ValueError('Destination already edited: '+name)
                for key,id in fields.items():
                    if key.startswith('photo-'):
                        data=z.read(id+'.jpg')
                        if hashlib.sha256(data).hexdigest()!=id or call('action=upload',data)['id']!=id:
                            raise ValueError('Incorrect photo checksum')
                call('page='+name+'&action=publish',{'revision':'','fields':fields})
                if call('page='+name)['fields']!=fields:
                    raise ValueError('Could not verify '+name)
    print(mode,'complete for',len(pages),'edited pages')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=['export','restore'])
    parser.add_argument('origin')
    parser.add_argument('archive')
    transfer(**vars(parser.parse_args()))
