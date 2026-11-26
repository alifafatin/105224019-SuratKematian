async function deleteReportByRegistrationNumber(prisma, registrationNumber) {
  const result = await prisma.deathReport.deleteMany({
    where: { registrationNumber },
  });
  return result.count === 1;
}

module.exports = { deleteReportByRegistrationNumber };
