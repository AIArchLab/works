import sys,json
f,sector,lang,fields=sys.argv[1],sys.argv[2],sys.argv[3],json.loads(sys.argv[4])
h=open(f,encoding='utf-8').read()
js="""
(function(){
 function S(id,v){var e=document.getElementById(id); e.value=v;}
 applyLang(%s);
 S('f_sector','%s'); SECTOR='%s'; applyLang(%s);
 var F=%s; for(var k in F) S(k,F[k]);
 S('f_org','X'); try{S('f_impact','yes'); S('f_pd','yes')}catch(e){} S('f_type', T().types[5]); S('f_sys','sys'); S('f_count','10'); S('f_status', T().statuses[0]); S('f_summary','s');
 document.querySelector('#f_harm input[value=yes]').checked=true; 
 document.getElementById('f_major').checked=true;
 generate();
 var pre=document.createElement('pre'); pre.id='result';
 pre.textContent='ALERT:'+document.getElementById('alert').innerText+'\\nLINES:'+document.getElementById('lines').innerText+'\\nSCRIPT:'+OUT.script.slice(0,1800)+'\\nMEMO:'+OUT.memo;
 document.body.appendChild(pre);
})();
""" % (json.dumps(lang),sector,sector,json.dumps(lang),json.dumps(fields))
h=h.replace('</body>','<script>'+js+'</script></body>')
open('/tmp/run.html','w',encoding='utf-8').write(h)
