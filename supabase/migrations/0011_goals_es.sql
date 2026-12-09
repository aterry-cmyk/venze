-- Challenge names and rules in Spanish (Peru launch).
update public.goals g set title = v.t, details = v.d from (values
 ('juggle-25','25 dominadas seguidas','Solo con los pies. Una toma, cuerpo entero en cuadro.'),
 ('weak-foot-50','50 pases a la pared con la pierna menos hábil','En menos de 2 minutos. Muestra el cronómetro o cuenta en voz alta.'),
 ('crossbar-box','Pegarle al travesaño desde el área','Un golpe limpio desde dentro del área.'),
 ('juggle-100','100 dominadas seguidas','Se valen pies, muslos y cabeza.'),
 ('cone-slalom','Slalom de conos en menos de 12 s','6 conos en 10 m, ida y vuelta, con el cronómetro en cuadro.'),
 ('atw-3','Vuelta al mundo ×3','Tres seguidas sin que caiga la pelota.'),
 ('pens-5','5 de 5 penales','Contra un arquero que se tira. Una sola toma.'),
 ('top-corner-3','Ángulo ×3 desde el área','Tres de cinco remates al ángulo.'),
 ('crossbar-10','10 travesaños en 10 minutos','Cronómetro en cuadro.'),
 ('free-kick','Tiro libre al ángulo','Por encima de una barrera (maniquíes o jugadores).'),
 ('bicycle','Gol de chalaca','Reto de nivel: +1 nivel. Uno por semana.'),
 ('olympic','Gol olímpico','Directo de tiro de esquina. Reto de nivel: +1 nivel.'),
 ('own-half','Gol desde tu propia cancha','Graba desde atrás del remate para que se vea la línea de medio campo. Reto de nivel.'),
 ('team-20','Gol con 20 toques del equipo','Veinte pases y gol, grabado de principio a fin. Reto de nivel.')
) as v(id,t,d) where g.id = v.id;
