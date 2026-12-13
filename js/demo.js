// Só ao abrir o ficheiro local. A página publicada continua a usar o Quartéis 112.
if (location.protocol === "file:") {
  $("demoAviso").hidden = false;
  $("folhaCampos").disabled = true;
  $("notasFinesse").disabled = true;
  const exemplos = [
    { MORADA: "Praça do Comércio", COD_LOCAL: 1, lat: 38.7081, lng: -9.1365, zona: "Martim Moniz" },
    { MORADA: "Praça de Londres", COD_LOCAL: 2, lat: 38.7425, lng: -9.1368, zona: "Alvalade" }
  ];
  const frota = [
    ["Martim Moniz", "VUCI", "VOPE"], ["Dom Carlos", "VUCI", "VSAT"], ["Graça", "VTTU"],
    ["Santo Amaro", "VUCI", "VOPE"], ["Defensores de Chaves", "VUCI", "VE"],
    ["Monsanto", "VSAT"], ["Benfica", "VE", "VTTU"], ["Alvalade", "VUCI", "VOPE"],
    ["Encarnação", "VUCI"], ["Alta de Lisboa", "VE"], ["Marvila", "VLCI"]
  ];
  marcarGoMAP = () => estado("Demonstração · O goMAP está desligado.");
  q112 = async (tipo, dados) => {
    switch (tipo) {
      case "folhas": return { lista: [{ nome: "Demonstração", id: "demo" }], ativa: "demo" };
      case "aquecer": return;
      case "procurar": return exemplos.filter(x => semAcentos(x.MORADA).includes(semAcentos(dados))).map(x => ({ ...x }));
      case "areas":
      case "noPonto": {
        const { lat, lng } = dados;
        return { ponto: { lat, lng }, quartel: [dados.zona || "Martim Moniz"], chefe: { nomes: ["Exemplo"] } };
      }
      case "ocorrencias": return { linhas: [] };
      case "voluntarios": return { perto: ["BV Norte", "BV Centro", "BV Sul"].map((nome, i) => ({ nome, d: 1.4 + i })) };
      case "carros": {
        const todos = frota.flatMap(([quartel, ...tipos], i) => tipos.map(tipo => ({
          nome: tipo + " " + (i + 1), tipo, quartel, doLocal: dados.quarteis.includes(quartel),
          classe: "ok", texto: "Livre", d: 1.2 + i, condicao: []
        })));
        const vope = todos.filter(x => ["VOPE", "VLCI"].includes(x.tipo));
        return { todos, bat: dados.quarteis.includes("Alvalade") ? "2" : "BIDF", notas: [],
          vopeArea: vope.filter(x => x.doLocal), vopeOutros: vope.filter(x => !x.doLocal) };
      }
      default: throw new Error("Indisponível na demonstração");
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    caixa.placeholder = "Experimenta Praça do Comércio ou Praça de Londres";
    caixa.value = "Praça";
    pesquisar();
  });
}
