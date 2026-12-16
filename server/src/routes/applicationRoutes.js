const { Router } = require('express');
const c = require('../controllers/applicationController');
const validate = require('../middleware/validate');
const validateObjectId = require('../middleware/validateObjectId');
const s = require('../validators/applicationSchemas');

const router = Router();

router.get('/', validate(s.listQuery, 'query'), c.list);
router.post('/', validate(s.createApplication), c.create);
// /stats must come before /:id, or "stats" would be read as an id.
router.get('/stats', c.stats);
router.get('/:id', validateObjectId, c.getOne);
router.put('/:id', validateObjectId, validate(s.updateApplication), c.update);
router.patch('/:id/status', validateObjectId, validate(s.changeStatus), c.changeStatus);
router.delete('/:id', validateObjectId, c.remove);

module.exports = router;
