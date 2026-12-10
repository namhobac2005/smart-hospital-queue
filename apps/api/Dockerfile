FROM node:20-slim

# Prisma cần openssl
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Cài thư viện trước (để Docker cache, build lần sau nhanh hơn)
COPY package*.json ./
RUN npm ci

# Sinh Prisma Client từ schema
COPY prisma ./prisma
RUN npx prisma generate

# Chép phần code còn lại
COPY . .

EXPOSE 3000
CMD ["node", "src/index.js"]