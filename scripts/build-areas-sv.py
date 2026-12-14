"""Builds lib/areas/data/SV.json: El Salvador's 14 departamentos and 262 distritos (2024 reform).
Names: the Ministerio de Hacienda catalogue as packaged in distritos-sv (npm, MIT), with its abbreviations
written out ("STA ROSA GUACHI" -> "Santa Rosa Guachipilín"). Positions: GeoNames cities500 (CC BY 4.0) and the
countries-states-cities database (ODbL). Districts neither source has get their municipality's centre (else the
department's) and a 4th value of 1, so GPS detection skips them.
Usage: python3 scripts/build-areas-sv.py <distritos-sv dist/index.mjs> <csc city.json> <geonames cities500.txt>"""
import re
import json, unicodedata, sys, os
plain=lambda s: unicodedata.normalize("NFD",s).encode("ascii","ignore").decode().upper().replace("-"," ").strip()
FIX={"STA ROSA GUACHI":"Santa Rosa Guachipilín","STGO D LA FRONT":"Santiago de la Frontera","STA C MASAHUAT":"Santa Catarina Masahuat",
"STA I ISHUATAN":"Santa Isabel Ishuatán","SAN MARTIN":"San Martín","SANTO TOMAS":"Santo Tomás","STG TEXACUANGOS":"Santiago Texacuangos",
"SAN P TACACHICO":"San Pablo Tacachico","COLON":"Colón","ANTGO CUSCATLÁN":"Antiguo Cuscatlán","SN J VILLANUEVA":"San José Villanueva",
"CHILTIUPAN":"Chiltiupán","NVA CONCEPCIÓN":"Nueva Concepción","DULCE NOM MARÍA":"Dulce Nombre de María","NOMBRE DE JESUS":"Nombre de Jesús",
"SAN ANT LA CRUZ":"San Antonio de la Cruz","SAN ANT RANCHOS":"San Antonio Los Ranchos","SAN I LABRADOR":"San Isidro Labrador",
"SAN J CANCASQUE":"San José Cancasque","SN MIG MERCEDES":"San Miguel de Mercedes","SAN JOSE FLORES":"San José Las Flores",
"SAN LUIS CARMEN":"San Luis del Carmen","SAN J GUAYABAL":"San José Guayabal","ORAT CONCEPCIÓN":"Oratorio de Concepción",
"SAN B PERULAPIA":"San Bartolomé Perulapía","SAN P PERULAPÁN":"San Pedro Perulapán","SAN RAF CEDROS":"San Rafael Cedros",
"STA C MICHAPA":"Santa Cruz Michapa","SAN RAMON":"San Ramón","STA C ANALQUITO":"Santa Cruz Analquito","SN FCO CHINAMEC":"San Francisco Chinameca",
"SN ANT MASAHUAT":"San Antonio Masahuat","SN LUIS LA HERR":"San Luis La Herradura","STA MA OSTUMA":"Santa María Ostuma",
"STGO NONUALCO":"Santiago Nonualco","SAN J NONUALCO":"San Juan Nonualco","SAN R OBRAJUELO":"San Rafael Obrajuelo",
"PARAÍSO OSORIO":"Paraíso de Osorio","MERCED LA CEIBA":"Mercedes La Ceiba","ANAMOROS":"Anamorós","CONCEP DE OTE":"Concepción de Oriente",
"SAN JOSE":"San José","SANTA ROSA LIMA":"Santa Rosa de Lima","MEANG DEL GOLFO":"Meanguera del Golfo","STGO DE MARÍA":"Santiago de María",
"SN BUENAVENTURA":"San Buenaventura","CONCEP BATRES":"Concepción Batres","PTO EL TRIUNFO":"Puerto El Triunfo","SAN FCO JAVIER":"San Francisco Javier",
"SN EST CATARINA":"San Esteban Catarina","SAN CAY ISTEPEQ":"San Cayetano Istepeque","NVO EDÉN S JUAN":"Nuevo Edén de San Juan",
"SAN LUIS REINA":"San Luis de la Reina","SAN ANT D MOSCO":"San Antonio del Mosco","SAN RAF ORIENTE":"San Rafael Oriente","EL TRANSITO":"El Tránsito",
"DELIC DE CONCEP":"Delicias de Concepción","SAN FCO GOTERA":"San Francisco Gotera"}
SMALL={"de","del","la","las","los","y"}
def title(s):
    w=s.lower().split(); return " ".join(x if (i>0 and x in SMALL) else x[:1].upper()+x[1:] for i,x in enumerate(w))
# MH department code -> ISO 3166-2:SV code + name
DEP={"01":("AH","Ahuachapán"),"02":("SA","Santa Ana"),"03":("SO","Sonsonate"),"04":("CH","Chalatenango"),"05":("LI","La Libertad"),
"06":("SS","San Salvador"),"07":("CU","Cuscatlán"),"08":("PA","La Paz"),"09":("CA","Cabañas"),"10":("SV","San Vicente"),
"11":("US","Usulután"),"12":("SM","San Miguel"),"13":("MO","Morazán"),"14":("UN","La Unión")}
GN={"01":"AH","02":"CA","03":"CH","04":"CU","05":"LI","06":"PA","07":"UN","08":"MO","09":"SM","10":"SS","11":"SA","12":"SV","13":"SO","14":"US"}

def mh_catalogue(path):
    t = open(path, encoding="utf-8").read()
    i = t.index("var s=[") + 6; depth = 0
    for j in range(i, len(t)):
        if t[j] == "[": depth += 1
        elif t[j] == "]":
            depth -= 1
            if depth == 0: break
    lit = re.sub(r"\\x([0-9A-Fa-f]{2})", lambda m: "\\u00" + m[1], t[i:j + 1])
    lit = re.sub(r"([{,])(\w+):", r'\1"\2":', lit)
    return [d for d in json.loads(lit) if d["codigo"] != "00"]
mh=mh_catalogue(sys.argv[1])
gn=[]
for line in open(sys.argv[3],encoding="utf-8"):
    f=line.rstrip("\n").split("\t")
    if f[8]=="SV": gn.append({"name":f[1],"alt":f[3].split(",") if f[3] else [],"lat":f[4],"lng":f[5],"admin1":f[10]})
csc=[x for x in json.load(open(sys.argv[2])) if x[1]=="SV"]
pts={}
anyw={}
for x in gn:
    pts.setdefault((GN[x["admin1"]],plain(x["name"])),(float(x["lat"]),float(x["lng"])))
    for nm in [x["name"]]: anyw.setdefault(plain(nm),[]).append((float(x["lat"]),float(x["lng"])))
for c in csc: pts.setdefault((c[2],plain(c[0])),(float(c[3]),float(c[4])))
ALIAS={"CIUDAD DELGADO":["DELGADO"],"SAN FRANCISCO GOTERA":["SAN FRANCISCO"],"SANTA TECLA":["NUEVA SAN SALVADOR"],"PUERTO EL TRIUNFO":["PUERTO EL TRIUNFO"],
"SAN JUAN OPICO":["OPICO"],"CONCEPCION DE ATACO":["ATACO"],"SAN SEBASTIAN SALITRILLO":["SALITRILLO"],"LA LIBERTAD":["PUERTO DE LA LIBERTAD"]}
states=[]; miss=[]
from collections import Counter
ALLN=Counter(plain(FIX.get(dd["distrito"]) or title(dd["distrito"])) for d in mh for m in d["municipios"] for dd in m["distritos"])
for d in mh:
    code,name=DEP[d["codigo"]]
    rows=[]
    for m in d["municipios"]:
        for dd in m["distritos"]:
            n=FIX.get(dd["distrito"]) or title(dd["distrito"])
            p=None
            for k in [plain(n)]+ALIAS.get(plain(n),[]):
                p=p or pts.get((code,k))
            if not p and len(anyw.get(plain(n),[]))==1 and ALLN[plain(n)]==1: p=anyw[plain(n)][0]
            rows.append([n,p,m["municipio"],bool(p)])
    # fill: municipality centroid of known, else department centroid
    known=[r[1] for r in rows if r[3]]
    dc=(sum(a for a,_ in known)/len(known),sum(b for _,b in known)/len(known))
    for r in rows:
        if not r[1]:
            mk=[q[1] for q in rows if q[2]==r[2] and q[3]]
            r[1]=(sum(a for a,_ in mk)/len(mk),sum(b for _,b in mk)/len(mk)) if mk else dc
            miss.append((code,r[0],"mun" if mk else "dep"))
    cities=sorted([[r[0],round(r[1][0],4),round(r[1][1],4)]+([] if r[3] else [1]) for r in rows],key=lambda c:plain(c[0]))
    states.append({"code":code,"name":name,"tz":"America/El_Salvador","cities":cities})
states.sort(key=lambda s:plain(s["name"]))
for s in states:
    names=[c[0] for c in s["cities"]]; assert len(names)==len(set(names)),(s["code"],names)
print(len(states),"states",sum(len(s["cities"]) for s in states),"districts; matched",sum(len(s["cities"]) for s in states)-len(miss),"approx",len(miss))
out=os.path.join(os.path.dirname(__file__),"..","lib","areas","data","SV.json")
json.dump({"code":"SV","states":states},open(out,"w"),ensure_ascii=False,separators=(",",":"))
