// O servidor entrega apenas o pacote cifrado. A palavra-passe não sai do navegador.
(() => {
  if (location.protocol !== "https:" || window.top !== window) return;
  const form = $("obterScript"), senha = $("senhaScript"), botao = $("descarregarScript");
  const versao = $("versaoScript"), estado = $("estadoScript");
  let pacote;
  $("tituloScript").hidden = form.hidden = false;
  const bytes = texto => Uint8Array.from(atob(texto), c => c.charCodeAt(0));
  const utf8 = new TextEncoder();

  async function abrir(p, palavra) {
    const base = await crypto.subtle.importKey("raw", utf8.encode(palavra), "PBKDF2", false, ["deriveKey"]);
    const chave = await crypto.subtle.deriveKey({
      name: "PBKDF2", hash: "SHA-256", salt: bytes(p.sal), iterations: 600000
    }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes(p.iv), additionalData: utf8.encode("q112-v1:" + p.versao)
    }, chave, bytes(p.dados));
  }

  function mostrarVersao() {
    if (!pacote) return;
    const v = pacote.versao, instaladas = [...versoesVistas];
    const instalada = instaladas[0];
    const maisNova = instalada && v.localeCompare(instalada, "pt", { numeric: true }) > 0;
    versao.textContent = instaladas.length > 1 ? "Várias versões instaladas. Verifica o Tampermonkey."
      : !instalada ? "Script não detetado. Disponível v" + v
      : instalada === v ? "Atualizado · v" + v
      : "Instalada v" + instalada + " · Disponível v" + v;
    botao.textContent = (maisNova ? "Descarregar atualização v" : "Descarregar script v") + v;
    $("tabFolha").textContent = maisNova ? "⚙ Definições · Atualização" : "⚙ Definições";
  }

  async function carregar() {
    botao.disabled = true;
    try {
      const r = await fetch("quarteis-112.json", { cache: "no-cache", credentials: "omit" });
      if (!r.ok) throw new Error();
      const p = await r.json();
      if (!/^\d+(\.\d+)+$/.test(p.versao) || !p.sal || !p.iv || !p.dados) throw new Error();
      pacote = p;
      mostrarVersao();
      $("rotuloSenha").hidden = senha.disabled = false;
    } catch {
      versao.textContent = "Não foi possível obter o pacote do Quartéis 112.";
      botao.textContent = "Tentar novamente";
    } finally {
      botao.disabled = false;
    }
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!pacote) return carregar();
    senha.disabled = botao.disabled = true;
    estado.textContent = "A desencriptar neste dispositivo…";
    try {
      const pedido = abrir(pacote, senha.value.trim());
      senha.value = "";
      const ficheiro = await pedido;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ficheiro], { type: "application/octet-stream" }));
      a.download = "quarteis-112.user.js";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      estado.textContent = "Download iniciado. Instala o ficheiro no Tampermonkey e carrega em F5.";
    } catch {
      estado.textContent = "Palavra-passe incorreta ou ficheiro danificado. Tenta novamente.";
    } finally {
      senha.disabled = botao.disabled = false;
    }
  });
  let total = 0;
  document.addEventListener("q112-resposta", () => {
    if (total === versoesVistas.size) return;
    total = versoesVistas.size;
    mostrarVersao();
  });
  window.addEventListener("pagehide", () => { senha.value = ""; });
  carregar();
})();
