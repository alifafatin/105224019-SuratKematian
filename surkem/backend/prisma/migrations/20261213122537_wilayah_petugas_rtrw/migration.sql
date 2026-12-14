-- CreateTable
CREATE TABLE "PetugasWilayah" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "rt" TEXT NOT NULL,
    "rw" TEXT NOT NULL,
    "kelurahan" TEXT NOT NULL,
    "kecamatan" TEXT NOT NULL,
    "city" TEXT NOT NULL,

    CONSTRAINT "PetugasWilayah_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PetugasWilayah_userId_key" ON "PetugasWilayah"("userId");

-- CreateIndex
CREATE INDEX "PetugasWilayah_city_kecamatan_kelurahan_rw_rt_idx" ON "PetugasWilayah"("city", "kecamatan", "kelurahan", "rw", "rt");

-- AddForeignKey
ALTER TABLE "PetugasWilayah" ADD CONSTRAINT "PetugasWilayah_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AuthUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
