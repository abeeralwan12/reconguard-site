'use strict';
const { config, send } = require('../lib/util');
module.exports = (req, res) => {
  const c = config();
  send(res, 200, { priceText: c.priceText, productName: c.productName, commissionPercent: c.commissionPercent, holdDays: c.holdDays, supportEmail: c.supportEmail, minPayoutUsd: c.minPayoutCents / 100, whatsapp: c.whatsapp, videoUrl: c.videoUrl, legalEntity: c.legalEntity, installOffer: c.installOffer, leadDiscount: c.leadDiscount });
};
