-- 0021 · Clubs from the United States, Colombia and Brazil, so players there can pick their team.
-- Well-known clubs of each country (not a claim about this season's divisions); staff can add or hide any
-- in Admin → Equipos, and add the official YouTube channel there. Names only: no crests.
insert into public.teams (id, name, kind, country, league, sort) values
 -- United States (MLS)
 ('atlanta-united','Atlanta United','club','US','Estados Unidos',91), ('austin-fc','Austin FC','club','US','Estados Unidos',91),
 ('charlotte-fc','Charlotte FC','club','US','Estados Unidos',91), ('chicago-fire','Chicago Fire','club','US','Estados Unidos',91),
 ('fc-cincinnati','FC Cincinnati','club','US','Estados Unidos',91), ('colorado-rapids','Colorado Rapids','club','US','Estados Unidos',91),
 ('columbus-crew','Columbus Crew','club','US','Estados Unidos',91), ('dc-united','D.C. United','club','US','Estados Unidos',91),
 ('fc-dallas','FC Dallas','club','US','Estados Unidos',91), ('houston-dynamo','Houston Dynamo','club','US','Estados Unidos',91),
 ('la-galaxy','LA Galaxy','club','US','Estados Unidos',91), ('lafc','LAFC','club','US','Estados Unidos',91),
 ('minnesota-united','Minnesota United','club','US','Estados Unidos',91), ('nashville-sc','Nashville SC','club','US','Estados Unidos',91),
 ('new-england-revolution','New England Revolution','club','US','Estados Unidos',91), ('nycfc','New York City FC','club','US','Estados Unidos',91),
 ('ny-red-bulls','New York Red Bulls','club','US','Estados Unidos',91), ('orlando-city','Orlando City','club','US','Estados Unidos',91),
 ('philadelphia-union','Philadelphia Union','club','US','Estados Unidos',91), ('portland-timbers','Portland Timbers','club','US','Estados Unidos',91),
 ('real-salt-lake','Real Salt Lake','club','US','Estados Unidos',91), ('san-diego-fc','San Diego FC','club','US','Estados Unidos',91),
 ('san-jose-earthquakes','San Jose Earthquakes','club','US','Estados Unidos',91), ('seattle-sounders','Seattle Sounders','club','US','Estados Unidos',91),
 ('sporting-kc','Sporting Kansas City','club','US','Estados Unidos',91), ('st-louis-city','St. Louis City SC','club','US','Estados Unidos',91),
 -- Colombia
 ('atletico-nacional','Atlético Nacional','club','CO','Colombia',60), ('millonarios','Millonarios','club','CO','Colombia',60),
 ('america-de-cali','América de Cali','club','CO','Colombia',60), ('deportivo-cali','Deportivo Cali','club','CO','Colombia',61),
 ('santa-fe','Independiente Santa Fe','club','CO','Colombia',61), ('junior','Junior de Barranquilla','club','CO','Colombia',61),
 ('dim','Independiente Medellín','club','CO','Colombia',61), ('once-caldas','Once Caldas','club','CO','Colombia',62),
 ('deportes-tolima','Deportes Tolima','club','CO','Colombia',62), ('bucaramanga','Atlético Bucaramanga','club','CO','Colombia',62),
 ('deportivo-pereira','Deportivo Pereira','club','CO','Colombia',62), ('envigado','Envigado','club','CO','Colombia',62),
 ('aguilas-doradas','Águilas Doradas','club','CO','Colombia',62), ('boyaca-chico','Boyacá Chicó','club','CO','Colombia',62),
 ('deportivo-pasto','Deportivo Pasto','club','CO','Colombia',62), ('alianza-fc','Alianza FC','club','CO','Colombia',62),
 ('fortaleza-ceif','Fortaleza CEIF','club','CO','Colombia',62), ('llaneros','Llaneros','club','CO','Colombia',62),
 ('jaguares-cordoba','Jaguares de Córdoba','club','CO','Colombia',62), ('union-magdalena','Unión Magdalena','club','CO','Colombia',62),
 ('cucuta-deportivo','Cúcuta Deportivo','club','CO','Colombia',62),
 -- Brazil
 ('corinthians','Corinthians','club','BR','Brasil',80), ('sao-paulo','São Paulo','club','BR','Brasil',80),
 ('santos','Santos','club','BR','Brasil',80), ('fluminense','Fluminense','club','BR','Brasil',81),
 ('vasco','Vasco da Gama','club','BR','Brasil',81), ('botafogo','Botafogo','club','BR','Brasil',81),
 ('gremio','Grêmio','club','BR','Brasil',81), ('internacional','Internacional','club','BR','Brasil',81),
 ('atletico-mineiro','Atlético Mineiro','club','BR','Brasil',81), ('cruzeiro','Cruzeiro','club','BR','Brasil',81),
 ('bahia','Bahia','club','BR','Brasil',82), ('fortaleza','Fortaleza','club','BR','Brasil',82),
 ('ceara','Ceará','club','BR','Brasil',82), ('sport-recife','Sport Recife','club','BR','Brasil',82),
 ('vitoria','Vitória','club','BR','Brasil',82), ('athletico-pr','Athletico Paranaense','club','BR','Brasil',82),
 ('coritiba','Coritiba','club','BR','Brasil',82), ('bragantino','Red Bull Bragantino','club','BR','Brasil',82),
 ('juventude','Juventude','club','BR','Brasil',82), ('mirassol','Mirassol','club','BR','Brasil',82),
 ('chapecoense','Chapecoense','club','BR','Brasil',82), ('remo','Remo','club','BR','Brasil',82),
 ('goias','Goiás','club','BR','Brasil',82), ('america-mg','América Mineiro','club','BR','Brasil',82)
on conflict (id) do nothing;
