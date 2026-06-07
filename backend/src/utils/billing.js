function addBillingInterval(date, cycle) {
  const next = new Date(date);

  if (cycle === "weekly") {
    next.setDate(next.getDate() + 7);
    return next;
  }

  if (cycle === "yearly") {
    next.setFullYear(next.getFullYear() + 1);
    return next;
  }

  next.setMonth(next.getMonth() + 1);
  return next;
}

function toMysqlDate(date) {
  return new Date(date).toISOString().slice(0, 10);
}

module.exports = { addBillingInterval, toMysqlDate };
