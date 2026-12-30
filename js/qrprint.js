/* „Prenta merki" á tækjaspjaldinu (detailview.js), sem opnast líka eftir skönnun.
   Var eigið sniðmát með 24×24 / 24×40 mm síðu sem hitti ekki á borðann; fer nú sömu leið og söluborðið (08, 18×70 mm). */
(function(){
  'use strict';
  function printLabel(unit){
    if (!unit) return;
    if (!window.QrLabelCustomer) { alert('Miðaprentunin er ekki hlaðin. Endurhladdu síðuna.'); return; }
    QrLabelCustomer.prentaTaeki(unit, unit.client, unit.phone);
  }
  window.printQRLabel = printLabel;
})();
