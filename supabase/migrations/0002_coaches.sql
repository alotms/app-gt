-- Ligar Gabriel e Thaila como coaches da GT.
-- 1. No Supabase, vá em Authentication > Users > Add user e crie os dois logins pelo e-mail.
-- 2. Troque os e-mails abaixo pelos verdadeiros e rode este arquivo no SQL Editor.

insert into coaches (user_id, treinador_id, nome)
select id, '00000000-0000-0000-0000-00000000a001', 'Gabriel' from auth.users where email = 'EMAIL_DO_GABRIEL@exemplo.com';

insert into coaches (user_id, treinador_id, nome)
select id, '00000000-0000-0000-0000-00000000a001', 'Thaila' from auth.users where email = 'EMAIL_DA_THAILA@exemplo.com';
