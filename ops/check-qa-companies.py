import json, os, sys, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright

rows=json.loads((Path(os.environ['LOCALAPPDATA'])/'AMG-Private/empresas-qa.json').read_text())
assert [r['slug'] for r in rows]==['amg-qa-norte','amg-qa-sur']
hub='https://portafolio.amgdeveloper.cl'; core='https://auth.amgdeveloper.cl'
routes={'citas':'customers','espacios':'customers','crm':'customers','inventario':'categories','activos':'assets','solicitudes':'requests','checklists':'templates','cotizaciones':'quotes','pagos':'charges','taller':'clientes'}
def origin(s): return 'https://'+('agrobot' if s=='agrobot' else 'demo-'+s)+'.amgdeveloper.cl'
def identity(s): return '/api/auth/me' if s=='agrobot' else '/api/auth/inicio' if s in ('taller','vitaria') else '/api/me'
def payload(s,m):
    return {'activos':{'code':m,'name':m,'category':'QA'},'solicitudes':{'title':m,'requesterName':m},'cotizaciones':{'customerName':m,'title':m},'pagos':{'customerName':m,'concept':'QA sin abono','amountCents':100},'taller':{'nombre':m}}.get(s,{'name':m})
mark=['QA-'+r['slug'][-3:]+'-'+uuid.uuid4().hex[:7] for r in rows]
failed=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome'); contexts=[]; opened=[[],[]]
    try:
        for r in rows:
            ctx=browser.new_context();contexts.append(ctx);api=ctx.request
            assert api.post(core+'/api/auth/login',data={'email':r['email'],'password':r['password']},max_redirects=0).status==200
            assert api.get(hub+'/hub').ok and api.get(hub+'/api/session').json()['signedIn']
        for slug in (sys.argv[1:] or [*routes,'agrobot','vitaria']):
            try:
                orgs=[]
                for i,c in enumerate(contexts):
                    api=c.request
                    op=api.get(hub+'/hub/open/'+slug,timeout=20000);assert op.ok and op.url.startswith(origin(slug)+'/'),f'abrir HTTP {op.status}'
                    me=api.get(origin(slug)+identity(slug));assert me.ok,'identidad'; obj=me.json()
                    org=obj.get('organization') or obj.get('organizacion') or obj.get('org') or {};orgs.append(org);opened[i].append(slug)
                assert all(orgs) and orgs[0]!=orgs[1],'identidades de organización no distintas'
                if slug=='agrobot':print('OK AgroBot: identidades distintas; sin modelo de datos por empresa',flush=True);continue
                url=origin(slug)+'/api/'+routes[slug]
                for i,c in enumerate(contexts):
                    res=c.request.post(url,data=payload(slug,mark[i]),headers={'origin':origin(slug)},max_redirects=0);assert res.ok,f'alta HTTP {res.status}'
                for i,c in enumerate(contexts):
                    res=c.request.get(url);assert res.ok; body=json.dumps(res.json());assert mark[i] in body and mark[1-i] not in body,'separación de listados no confirmada'
                print('OK',slug,'dos altas y dos listados separados',flush=True)
            except Exception as e:
                failed.append(slug);print('PENDIENTE',slug,str(e) if isinstance(e,AssertionError) else type(e).__name__,flush=True)
    finally:
        for i,c in enumerate(contexts):
            try:
                api=c.request;assert api.post(core+'/api/auth/logout').ok
                assert api.get(hub+'/api/session').json()['signedIn']==False
                for slug in opened[i]:assert api.get(origin(slug)+identity(slug),max_redirects=0).status in (401,403),slug
                print('OK logout',rows[i]['name'],len(opened[i]),'productos',flush=True)
            finally:c.close()
        browser.close()
sys.exit(bool(failed))
