# SALMATQ 🟢

Plataforma de trading de criptomonedas con precios en vivo, gráficos, libro de órdenes y chat de IA integrado.

## Archivos

```
salmatq/
├── index.html   → estructura de la app
├── style.css    → estilos (tema dark)
├── app.js       → lógica + chat IA
└── README.md
```

## Setup rápido

### 1. Añadir tu API key de Anthropic

Abre `app.js` y busca la línea:

```js
const ANTHROPIC_API_KEY = 'YOUR_API_KEY_HERE';
```

Cámbiala por tu key real de https://console.anthropic.com

### 2. Abrir en el navegador

Simplemente abre `index.html` en tu navegador. No necesita servidor.

> ⚠️ **Nota sobre la API key**: Para producción real, nunca expongas la API key en el frontend. Usa un backend (Node.js, etc.) que haga las llamadas a Anthropic.

## Subir a GitHub

```bash
# 1. Crea un repo nuevo en github.com (sin README)

# 2. En tu terminal, dentro de la carpeta salmatq:
git init
git add .
git commit -m "🚀 Initial commit - SALMATQ"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/salmatq.git
git push -u origin main
```

## Publicar gratis con GitHub Pages

1. Ve a tu repo en GitHub
2. Settings → Pages
3. Source: `main` branch, carpeta `/` (root)
4. Guarda — en 1-2 minutos tendrás una URL pública tipo `https://tu-usuario.github.io/salmatq`

## Features

- ✅ 8 pares cripto con precios en tiempo real simulados
- ✅ Gráfico de precio + volumen interactivo
- ✅ Libro de órdenes con profundidad visual
- ✅ Formulario de buy/sell
- ✅ Chat de IA (Claude) con contexto del mercado en vivo
- ✅ Ticker animado
- ✅ Portfolio strip con valor actualizado
