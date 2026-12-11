import { Router } from 'express';
import { createUser, getUser, listUsers, removeUser, updateUser } from '../controllers/userController.js';

const router = Router();

router.get('/', listUsers);
router.get('/:id', getUser);
router.post('/', createUser);
router.put('/:id', updateUser);
router.delete('/:id', removeUser);

export default router;
