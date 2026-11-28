const redondearMoneda = (valor) => {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) {
    return valor;
  }

  const redondeado = Math.round((Math.abs(valor) + Number.EPSILON) * 100) / 100;
  return valor < 0 ? -redondeado : redondeado;
};

module.exports = redondearMoneda;
