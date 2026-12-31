const USER = "XxTofu";

// Repositories that should NOT appear on the site (exact repo names)
const ESCONDER = ["MyBot", "XxTofu"];

// Creates an element with text (textContent avoids injecting outside HTML)
function criar(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

// Fetches JSON and caches it in the browser to avoid hitting the API rate limit
async function pedirJSON(url, minutos = 30) {
  const chave = "gh:" + url;

  try {
    const guardado = JSON.parse(localStorage.getItem(chave));
    if (guardado && Date.now() - guardado.t < minutos * 60000) {
      return guardado.d;
    }
  } catch (e) {}

  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  const dados = await res.json();

  try {
    localStorage.setItem(chave, JSON.stringify({ t: Date.now(), d: dados }));
  } catch (e) {}

  return dados;
}

function mensagemErro(e, texto) {
  if (e.message === "403" || e.message === "429") {
    return "GitHub request limit reached. Try again in a while.";
  }
  return texto;
}

/*GitHub profile  */

async function carregarPerfil() {
  const caixa = document.getElementById("perfil");
  if (!caixa) return;

  try {
    const p = await pedirJSON(`https://api.github.com/users/${USER}`);

    const img = document.createElement("img");
    img.src = p.avatar_url;
    img.alt = `Avatar of ${p.login}`;

    const info = criar("div");
    info.append(
      criar("h3", p.name || p.login),
      criar("p", p.bio || ""),
      criar("p", `${p.public_repos} repositories · ${p.followers} followers`)
    );

    const link = criar("a", "View GitHub profile", "botao");
    link.href = p.html_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    info.append(link);

    caixa.textContent = "";
    caixa.append(img, info);
  } catch (e) {
    console.error(e);
    caixa.textContent = mensagemErro(e, "Could not load the GitHub profile.");
  }
}

/*README inside the details box */

// Turns a relative link/image from a README into an absolute GitHub URL
function resolverURL(url, r, tipo) {
  if (!url) return null;
  const base = tipo === "img"
    ? `https://raw.githubusercontent.com/${r.full_name}/${r.default_branch}/`
    : `${r.html_url}/blob/${r.default_branch}/`;
  try {
    const u = new URL(url, base);
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.href : null;
  } catch (e) {
    return null;
  }
}

// Fetches the README already rendered as HTML (cached for 30 minutes)
async function pedirReadme(r, minutos = 30) {
  const chave = `gh:readme:${r.full_name}`;

  try {
    const guardado = JSON.parse(localStorage.getItem(chave));
    if (guardado && Date.now() - guardado.t < minutos * 60000) {
      return guardado.html;
    }
  } catch (e) {}

  const res = await fetch(`https://api.github.com/repos/${r.full_name}/readme`, {
    headers: { Accept: "application/vnd.github.html+json" }
  });
  if (res.status === 404) return null;   // repository without README
  if (!res.ok) throw new Error(res.status);
  const html = await res.text();

  try {
    localStorage.setItem(chave, JSON.stringify({ t: Date.now(), html }));
  } catch (e) {}

  return html;
}

async function mostrarReadme(r, caixa) {
  caixa.textContent = "Loading README...";
  try {
    const html = await pedirReadme(r);
    if (!html) {
      caixa.textContent = "This repository has no README.";
      return;
    }

    // DOMParser builds the HTML without running anything
    const doc = new DOMParser().parseFromString(html, "text/html");

    doc.querySelectorAll("a.anchor, source").forEach(el => el.remove());

    doc.querySelectorAll("img").forEach(img => {
      const src = resolverURL(img.getAttribute("src"), r, "img");
      if (src) {
        img.src = src;
        img.removeAttribute("srcset");
        img.loading = "lazy";
      } else {
        img.remove();
      }
    });

    doc.querySelectorAll("a[href]").forEach(a => {
      const href = a.getAttribute("href");
      const url = href.startsWith("#") ? null : resolverURL(href, r, "link");
      if (url) {
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      } else {
        a.removeAttribute("href");
      }
    });

    caixa.textContent = "";
    caixa.append(...doc.body.childNodes);
  } catch (e) {
    console.error(e);
    caixa.textContent = mensagemErro(e, "Could not load the README.");
  }
}

/* Project cards + details box */

function criarCartao(r) {
  const card = criar("div", null, "card");
  card.tabIndex = 0;
  card.setAttribute("aria-haspopup", "dialog");

  card.append(
    criar("h3", r.name),
    criar("p", r.description || "No description."),
    criar("p", `${r.language || "—"} · ⭐ ${r.stargazers_count}`)
  );

  const link = criar("a", "View on GitHub", "botao");
  link.href = r.html_url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  card.append(link);

  // Click on the card (but not on the link) opens the details box
  card.addEventListener("click", e => {
    if (e.target.closest("a")) return;
    abrirDetalhes(r);
  });

  // Same thing with the keyboard
  card.addEventListener("keydown", e => {
    if (e.target !== card) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirDetalhes(r);
    }
  });

  return card;
}

function abrirDetalhes(r) {
  const dialog = document.getElementById("detalhes");
  if (!dialog) return;
  dialog.textContent = "";

  const data = new Date(r.pushed_at).toLocaleDateString("en-GB");
  const conteudo = criar("div", null, "modal-conteudo");

  conteudo.append(
    criar("h3", r.name),
    criar("p", r.description || "No description."),
    criar("p", `${r.language || "—"} · ⭐ ${r.stargazers_count} · Last push: ${data}`)
  );

  if (r.topics && r.topics.length) {
    const tags = criar("div", null, "tags");
    r.topics.forEach(t => tags.append(criar("span", t)));
    conteudo.append(tags);
  }

  const acoes = criar("div", null, "acoes");

  const link = criar("a", "View on GitHub", "botao");
  link.href = r.html_url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const fechar = criar("button", "Close", "botao");
  fechar.type = "button";
  fechar.addEventListener("click", () => dialog.close());

  acoes.append(link, fechar);

  const readme = criar("div", null, "readme");

  conteudo.append(acoes, readme);
  dialog.append(conteudo);
  dialog.showModal();

  mostrarReadme(r, readme);
}

// Clicking the dark backdrop (outside the box) closes it
const dialogDetalhes = document.getElementById("detalhes");
if (dialogDetalhes) {
  dialogDetalhes.addEventListener("click", e => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });
}

async function carregarProjetos() {
  const caixa = document.getElementById("projetos");
  if (!caixa) return;

  try {
    const todos = await pedirJSON(
      `https://api.github.com/users/${USER}/repos?sort=updated&per_page=12`
    );

    const escondidos = ESCONDER.map(n => n.toLowerCase());
    const repos = todos.filter(
      r => !r.fork && !escondidos.includes(r.name.toLowerCase())
    );

    caixa.textContent = "";
    mostrarLinguagens(repos);

    repos
      .slice(0, 6)   // show at most 6
      .forEach(r => caixa.append(criarCartao(r)));
  } catch (e) {
    console.error(e);
    caixa.textContent = mensagemErro(e, "Could not load the projects.");
  }
}

/*Languages bar*/

function mostrarLinguagens(repos) {
  const caixa = document.getElementById("linguagens");
  if (!caixa) return;   // the page may not have this section

  const contagem = {};
  repos
    .filter(r => r.language)
    .forEach(r => {
      contagem[r.language] = (contagem[r.language] || 0) + 1;
    });

  const total = Object.values(contagem).reduce((a, b) => a + b, 0);
  if (total === 0) return;

  const cores = ["#ff7ac6", "#ffe566", "#60a5fa", "#a78bfa", "#34d399", "#fb923c"];
  const barra = criar("div", null, "barra");
  const legenda = criar("div", null, "legenda");

  Object.entries(contagem)
    .sort((a, b) => b[1] - a[1])
    .forEach(([lang, n], i) => {
      const cor = cores[i % cores.length];
      const pct = Math.round((n / total) * 100);

      const seg = criar("span");
      seg.style.width = `${(n / total) * 100}%`;
      seg.style.background = cor;
      seg.title = `${lang} ${pct}%`;
      barra.append(seg);

      const item = criar("span", `${lang} · ${pct}%`);
      item.style.color = cor;
      legenda.append(item);
    });

  caixa.textContent = "";
  caixa.append(barra, legenda);
}

/*Profile README */

async function carregarReadmePerfil() {
  const caixa = document.getElementById("readme-github");
  if (!caixa) return;

  try {
    const chave = `gh:readme:${USER}`;
    let guardado = null;
    try {
      guardado = JSON.parse(localStorage.getItem(chave) || "null");
    } catch (e) {}

    let html;
    if (guardado && Date.now() - guardado.t < 30 * 60000) {
      html = guardado.html;
    } else {
      const res = await fetch(`https://api.github.com/repos/${USER}/${USER}/readme`, {
        headers: { Accept: "application/vnd.github.html+json" }
      });
      if (!res.ok) throw new Error(res.status);
      html = await res.text();
      try {
        localStorage.setItem(chave, JSON.stringify({ t: Date.now(), html }));
      } catch (e) {}
    }

    // This HTML is rendered and sanitised by GitHub. Only use it for YOUR OWN repo.
    // For anyone else's README, sanitise it with DOMPurify first.
    caixa.innerHTML = html;
  } catch (e) {
    console.error(e);
    caixa.textContent = mensagemErro(e, "Could not load the profile README.");
  }
}

carregarPerfil();
carregarProjetos();
carregarReadmePerfil();