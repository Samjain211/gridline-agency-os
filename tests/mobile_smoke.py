"""Serve dist at 127.0.0.1:4190 and run with Python Playwright and Chromium installed. Only mocked data is used."""
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch()
 p=b.new_page(viewport=dict(width=390,height=840))
 p.set_default_timeout(6000)
 def mock(r):
  u=r.request.url
  if 'token?' in u: v=dict(access_token='mock',refresh_token='fake',expires_in=3600,token_type='bearer',user=dict(id='test'))
  elif 'gridline_staff' in u:v=[dict(role_name='Sales Executive',cadence='Every 3 hours',paused=False)]
  elif 'gridline_jobs' in u:
   prev=dict(role_name='Sales Executive',attempts=1,state='Done',task='Routine',result='OK',updated_at='2026-12-01T12:00:00Z')
   v=[dict(prev,id=str(i)) for i in range(250)] if 'limit=250' in u else [dict(prev,id='older',state='Queued',task='Prior assignment',attempts=0,updated_at='2026-11-01T12:00:00Z')]
  elif 'records' in u and r.request.method=='POST':
   v=dict(id='1',**r.request.post_data_json)
   v['details']['Concept']='Fixture concept'
  else:v=[]
  r.fulfill(json=v)
 p.route('https://*.supabase.co/**',mock)
 p.goto('http://127.0.0.1:4190')
 click=lambda t:p.get_by_role('button',name=t,exact=True).click()
 p.fill('[name=email]','test@example.org');p.fill('[name=password]','fixture');click('Sign in')
 click('Live Operations')
 p.get_by_text('Next · Prior assignment').wait_for()
 print('Older task visible')
 for m in ['Leads','Sales CRM','Projects','Clients','Calendar','Finance','Automations']:
  click(m);click('+ New')
  for i in p.locator('form input').all():
   i.fill({'number':'120','datetime-local':'2026-12-15T15:00','date':'2026-12-15'}.get(i.get_attribute('type'),'Test'))
  if m=='Leads':
   p.fill('[name=Contact]','test@example.org')
   p.fill('[name=City]','Florence, AL');p.fill('[name=Owner]','Fixture');p.select_option('[name=status]','Research')
   p.fill('[name=Draft]','Meeting idea')
  click('Save');p.get_by_role('heading',name='Test',exact=True).wait_for();print(m)
  if m=='Leads':
   p.get_by_text('Creative concept',exact=True).click()
   p.get_by_text('Fixture concept',exact=True).wait_for()
   click('Research queue');p.get_by_label('Market').select_option('Florence, AL')
   p.get_by_text('Review draft',exact=True).click()
   assert 'Meeting idea' in p.locator('article details').filter(has_text='Review draft').inner_text()
   assert 'mail.google.com' in p.get_by_text('Find draft in Gmail',exact=False).get_attribute('href')
   p.get_by_text('Plan a 20-minute call').click()
   p.locator('.lead input').fill("2030-01-12T15:00")
   assert '20300112T090000Z' in p.locator('.lead a').last.get_attribute('href')
   p.get_by_text('Brief an assistant').click()
   click('Sales Executive')
   assert 'Fixture concept' in p.locator('textarea').first.input_value()
   assert 'Meeting idea' in p.locator('textarea').first.input_value()
 click('AI Employees')
 for i in range(8):
  p.get_by_text('Open assistant →').nth(i).click();p.locator('textarea').fill('test');click('Draft on device');p.locator('textarea').nth(1).wait_for();click('AI Employees')
 click('Sign out');p.locator('[name=email]').wait_for();print('passed')
