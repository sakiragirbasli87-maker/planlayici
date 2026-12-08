// Kaynak pasajlardan hazırlanmış kısa Türkçe uyarlamalar. Birebir alıntı değildir.
export const dailyQuotes = Object.freeze([
  {text:'Elinde olanı özenle yap; elinde olmayanı olduğu gibi karşıla.',author:'Epiktetos',work:'El Kitabı, 1',url:'https://classics.mit.edu/Epictetus/epicench.html'},
  {text:'Bizi huzursuz eden yalnızca olaylar değil, onlara ilişkin yargılarımızdır.',author:'Epiktetos',work:'El Kitabı, 5',url:'https://classics.mit.edu/Epictetus/epicench.html'},
  {text:'Düşüncelerine özen göster; zihnin, sık sık düşündüklerinin rengini alır.',author:'Marcus Aurelius',work:'Kendime Düşünceler, 5.16',url:'https://classics.mit.edu/Antoninus/meditations.5.five.html'},
  {text:'Birlikte yaşam, birbirimize el uzatıp iş birliği yapmayı gerektirir.',author:'Alfred Adler',work:'İnsanı Tanımak, s. 200',url:'https://archive.org/stream/understandinghum0000adle_x0g4/understandinghum0000adle_x0g4_djvu.txt'},
  {text:'Önüne çıkan güçlüğü, iyi bir şey yapmak için kullan.',author:'Marcus Aurelius',work:'Kendime Düşünceler, 5.20',url:'https://classics.mit.edu/Antoninus/meditations.5.five.html'},
  {text:'Olanın hep istediğin gibi olmasını beklemek yerine, olanla uyum içinde ilerle.',author:'Epiktetos',work:'El Kitabı, 8',url:'https://classics.mit.edu/Epictetus/epicench.html'},
  {text:'Yaşamın görevlerini gücümüz dahilinde gördüğümüzde cesaretimiz gelişir.',author:'Alfred Adler',work:'İnsanı Tanımak, s. 25',url:'https://archive.org/stream/understandinghum0000adle_x0g4/understandinghum0000adle_x0g4_djvu.txt'},
  {text:'Gerekli olana odaklan; gereksiz işleri ve düşünceleri azalttığında kendine yer açarsın.',author:'Marcus Aurelius',work:'Kendime Düşünceler, 4.24',url:'https://classics.mit.edu/Antoninus/meditations.4.four.html'},
  {text:'Her güçlükte, onu karşılamak için hangi yeteneğine başvurabileceğini sor.',author:'Epiktetos',work:'El Kitabı, 10',url:'https://classics.mit.edu/Epictetus/epicench.html'},
  {text:'Kendine, yalnızken de başkalarıyla birlikteyken de koruyacağın bir duruş belirle.',author:'Epiktetos',work:'El Kitabı, 33',url:'https://classics.mit.edu/Epictetus/epicench.html'}
]);
export function quoteForDate(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw new TypeError('Geçerli bir gün seçin.');
  const [y,m,d]=day.split('-').map(Number),stamp=Date.UTC(y,m-1,d);
  if(new Date(stamp).toISOString().slice(0,10)!==day)throw new TypeError('Geçerli bir gün seçin.');
  const index=((Math.floor(stamp/86400000)%dailyQuotes.length)+dailyQuotes.length)%dailyQuotes.length;
  return dailyQuotes[index];
}
