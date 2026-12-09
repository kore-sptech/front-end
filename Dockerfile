# Etapa 1: Build da aplicação React
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

# Em produção, use o Nginx público como origem única para API e SSE.
ARG VITE_API_URL=/api
ARG VITE_SSE_URL=/api
ARG VITE_NOTIFICATION_API_URL=/notification
RUN npm run build

# Etapa 2: Servir com Nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
