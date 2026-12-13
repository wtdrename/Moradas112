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

  async function abrir(p, base) {
    const chave = await crypto.subtle.deriveKey({
      name: "PBKDF2", hash: "SHA-256", salt: bytes(p.sal), iterations: 600000
    }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes(p.iv), additionalData: utf8.encode("q112-v1:" + p.versao)
    }, chave, bytes(p.dados));
  }

  const auto = $("autoScript"), verificar = $("verificarScript"), ajuda = $("ajudaScript");
  const publica = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEAxn9P8aMk3WK0KmKchmH13sDpYdXA2LxggQzg/H0dn2JuMoXNnPa0lcmdhELJORBRaKnS/QKul+iY2etWeXkLQ==";
  let carregador, acessoGuardado = false, ocupado = false, consultado = false, temporizador;
  try { auto.checked = localStorage.getItem("q112-auto") !== "nao"; } catch {}
  const posterior = (a, b) => a.localeCompare(b, "en", { numeric: true }) > 0;
  const pendente = () => carregador && pacote && posterior(pacote.versao, carregador.preparada || carregador.ativa);
  const migrar = () => !carregador || pacote.carregador !== carregador.carregador;

  function mostrar() {
    const instalada = [...versoesVistas][0];
    const varias = versoesVistas.size > 1;
    const falta = pacote && (migrar() || pendente()) && !varias;
    const pedir = falta && !acessoGuardado;
    $("rotuloSenha").hidden = !pedir;
    senha.disabled = !pedir || ocupado;
    $("opcaoGuardar").hidden = !pedir || !memoria;
    esquecer.hidden = !acessoGuardado;
    $("opcaoAuto").hidden = !pacote;
    verificar.hidden = !carregador && !!pacote;
    verificar.disabled = esquecer.disabled = auto.disabled = guardar.disabled = botao.disabled = ocupado;
    botao.hidden = !falta;
    $("tabFolha").textContent = falta && (instalada || carregador) ? "⚙ Definições · Atualização" : "⚙ Definições";
    if (!pacote) return;
    if (varias) {
      versao.textContent = "Várias versões instaladas. Mantém apenas uma cópia no Tampermonkey.";
      ajuda.textContent = "";
      return;
    }
    const v = pacote.versao;
    if (!carregador) {
      versao.textContent = instalada ? "Quartéis 112 v" + instalada + " · Sem carregador"
        : "Carregador não detetado · Quartéis 112 v" + v;
      botao.textContent = instalada ? "Migrar para o carregador · v" + v : "Descarregar carregador · v" + v;
      ajuda.textContent = "Importa o ficheiro no Tampermonkey, confirma a instalação ou atualização e carrega em F5.";
    } else {
      versao.textContent = "Carregador v" + carregador.carregador + " ativo · Quartéis 112 v" + carregador.ativa
        + (carregador.preparada ? " · v" + carregador.preparada + " pronta para a próxima abertura"
          : falta ? " · Disponível v" + v : " · Atualizado");
      botao.textContent = migrar() ? "Descarregar novo carregador" : "Preparar atualização v" + v;
      ajuda.textContent = migrar() ? "Esta versão requer confirmação no Tampermonkey."
        : carregador.preparada ? "Atualiza as páginas com F5 quando for oportuno."
        : auto.checked && !acessoGuardado ? "Sem acesso guardado, a próxima atualização pedirá a palavra-passe."
        : auto.checked ? "Verifica ao abrir o Moradas 112. A nova versão só arranca na próxima abertura de cada página."
        : "Podes verificar e preparar as atualizações manualmente.";
    }
  }

  function consultar() {
    document.dispatchEvent(new CustomEvent("q112-consultar"));
  }
  function tentarAutomaticamente() {
    if (ocupado || consultado || !carregador || !pacote) return;
    consultado = true;
    if (pendente() && !migrar() && auto.checked && acessoGuardado && !botao.hidden) obter();
  }
  document.addEventListener("q112-carregador", e => {
    let d;
    try { d = JSON.parse(e.detail); } catch { return; }
    if (!d || typeof d.ativa !== "string" || typeof d.carregador !== "string") return;
    carregador = d;
    if (temporizador) {
      clearTimeout(temporizador);
      temporizador = null;
      ocupado = false;
      estado.textContent = d.erro || (d.preparada ? "Atualização validada e guardada." : "Versão mantida.");
    }
    mostrar();
    tentarAutomaticamente();
  });
  window.addEventListener("load", consultar, { once: true });
  document.addEventListener("q112-resposta", () => {
    if (!carregador && versoesVistas.size) consultar();
    mostrar();
  });

  async function carregar(manual = false) {
    if (ocupado) return;
    ocupado = true;
    estado.textContent = manual ? "A verificar…" : "";
    consultar();
    mostrar();
    try {
      const r = await fetch("quarteis-112.json", { cache: "no-store", credentials: "omit", redirect: "error" });
      if (!r.ok) throw new Error();
      const p = await r.json();
      if (!/^\d+\.\d+$/.test(p.versao) || !p.sal || !p.iv || !p.dados || !p.assinatura || !p.carregador) throw new Error();
      pacote = p;
      acessoGuardado = !!await acesso("ler").catch(() => { memoria = false; });
      consultar();
      if (manual) estado.textContent = pendente() ? "Nova versão disponível." : "Verificação concluída.";
    } catch {
      pacote = null;
      versao.textContent = "Não foi possível verificar a versão disponível.";
      estado.textContent = "Tenta novamente. A instalação atual continua a funcionar.";
    } finally { ocupado = false; mostrar(); }
    if (!manual) tentarAutomaticamente();
  }

  auto.addEventListener("change", () => {
    try { localStorage.setItem("q112-auto", auto.checked ? "sim" : "nao"); }
    catch { estado.textContent = "Não consegui guardar esta preferência."; }
    mostrar();
  });
  verificar.addEventListener("click", () => carregar(true));
  esquecer.addEventListener("click", async () => {
    ocupado = true;
    mostrar();
    try {
      await acesso("apagar");
      acessoGuardado = guardar.checked = false;
      estado.textContent = "Acesso apagado deste navegador.";
    } catch { estado.textContent = "Não foi possível apagar o acesso."; }
    finally { ocupado = false; mostrar(); }
  });

  async function obter() {
    if (!pacote || ocupado || botao.hidden) return;
    ocupado = true;
    const gravar = !acessoGuardado && guardar.checked;
    mostrar();
    estado.textContent = "A desencriptar e validar…";
    try {
      const pedido = acessoGuardado ? acesso("ler")
        : crypto.subtle.importKey("raw", utf8.encode(senha.value.trim()), "PBKDF2", false, ["deriveKey"]);
      senha.value = "";
      const base = await pedido;
      const ficheiro = await abrir(pacote, base);
      const k = await crypto.subtle.importKey("spki", bytes(publica), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, bytes(pacote.assinatura), ficheiro)) {
        estado.textContent = "Assinatura inválida. A instalação atual foi mantida.";
        return;
      }
      let aviso = "";
      if (gravar) {
        try {
          await acesso("guardar", base);
          acessoGuardado = true;
          aviso = "Acesso guardado. ";
        } catch { aviso = "Não foi possível guardar o acesso. "; }
      }
      if (!migrar()) {
        temporizador = setTimeout(() => {
          temporizador = null;
          ocupado = false;
          estado.textContent = "Sem confirmação do carregador. Carrega em F5 e confirma a versão.";
          mostrar();
        }, 8000);
        const detail = JSON.stringify({ script: new TextDecoder().decode(ficheiro), assinatura: pacote.assinatura });
        document.dispatchEvent(new CustomEvent("q112-atualizar", { detail }));
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ficheiro], { type: "application/octet-stream" }));
      a.download = "quarteis-112.user.js";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      estado.textContent = aviso + "Download iniciado. Importa o ficheiro no Tampermonkey e carrega em F5.";
    } catch {
      estado.textContent = acessoGuardado
        ? "O acesso guardado não funcionou. Esquece o acesso e introduz a palavra-passe."
        : "Palavra-passe incorreta ou ficheiro danificado. Tenta novamente.";
    } finally {
      if (!temporizador) ocupado = false;
      mostrar();
    }
  }
  form.addEventListener("submit", e => { e.preventDefault(); obter(); });
  window.addEventListener("pagehide", () => { senha.value = ""; });
  carregar();
})();
