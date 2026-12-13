// O servidor entrega apenas o pacote cifrado. A palavra-passe não sai do navegador.
(() => {
  if (location.protocol !== "https:" || window.top !== window) return;
  const form = $("obterScript"), senha = $("senhaScript"), botao = $("descarregarScript");
  const versao = $("versaoScript"), estado = $("estadoScript");
  const guardar = $("guardarScript"), esquecer = $("esquecerScript");
  let pacote, memoria = true;
  $("tituloScript").hidden = form.hidden = false;
  const bytes = texto => Uint8Array.from(atob(texto), c => c.charCodeAt(0));
  const utf8 = new TextEncoder();

  // Guarda a CryptoKey de derivação, não exportável. Cada versão usa um sal diferente.
  function acesso(acao, chave) {
    return new Promise((ok, falha) => {
      const pedido = indexedDB.open("moradas112-distribuicao", 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore("acesso");
      pedido.onerror = pedido.onblocked = () => falha();
      pedido.onsuccess = () => {
        const db = pedido.result;
        try {
          const tx = db.transaction("acesso", acao === "ler" ? "readonly" : "readwrite");
          const tabela = tx.objectStore("acesso");
          const consulta = acao === "ler" ? tabela.get("q112")
            : acao === "guardar" ? tabela.put(chave, "q112") : tabela.delete("q112");
          tx.oncomplete = () => ok(consulta.result);
          tx.onabort = () => falha();
        } catch (e) { falha(e); }
        finally { db.close(); }
      };
    });
  }

  function mostrarAcesso(ativo) {
    $("rotuloSenha").hidden = senha.disabled = ativo;
    $("opcaoGuardar").hidden = ativo || !memoria;
    esquecer.hidden = !ativo;
    guardar.checked = false;
  }

  async function abrir(p, base) {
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
      const chave = await acesso("ler").catch(() => { memoria = false; });
      mostrarAcesso(!!chave);
    } catch {
      versao.textContent = "Não foi possível obter o pacote do Quartéis 112.";
      botao.textContent = "Tentar novamente";
    } finally {
      botao.disabled = false;
    }
  }

  esquecer.addEventListener("click", async () => {
    esquecer.disabled = botao.disabled = true;
    try {
      await acesso("apagar");
      mostrarAcesso(false);
      estado.textContent = "Acesso apagado deste navegador.";
    } catch {
      estado.textContent = "Não foi possível apagar o acesso. Verifica os dados do site no navegador.";
    } finally { esquecer.disabled = botao.disabled = false; }
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (botao.disabled) return;
    if (!pacote) return carregar();
    const usarGuardada = senha.disabled, gravar = !usarGuardada && guardar.checked;
    senha.disabled = guardar.disabled = esquecer.disabled = botao.disabled = true;
    estado.textContent = "A desencriptar neste dispositivo…";
    try {
      const pedido = usarGuardada ? acesso("ler")
        : crypto.subtle.importKey("raw", utf8.encode(senha.value.trim()), "PBKDF2", false, ["deriveKey"]);
      senha.value = "";
      const base = await pedido;
      const ficheiro = await abrir(pacote, base);
      let aviso = "";
      if (gravar) {
        try {
          await acesso("guardar", base);
          mostrarAcesso(true);
          aviso = "Acesso guardado. ";
        } catch { aviso = "Não foi possível guardar o acesso. "; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ficheiro], { type: "application/octet-stream" }));
      a.download = "quarteis-112.user.js";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      estado.textContent = aviso + "Download iniciado. Instala o ficheiro no Tampermonkey e carrega em F5.";
    } catch {
      estado.textContent = usarGuardada
        ? "O acesso guardado não funcionou. Escolhe «Esquecer acesso guardado» e introduz a palavra-passe."
        : "Palavra-passe incorreta ou ficheiro danificado. Tenta novamente.";
    } finally {
      senha.disabled = $("rotuloSenha").hidden;
      guardar.disabled = esquecer.disabled = botao.disabled = false;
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
