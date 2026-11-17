
## Timer de medidas por interação real — concluído
Removido o efeito que observava largura/altura e podia disparar durante a hidratação de valores iniciais. O único `measuresTimerRef` agora é iniciado exclusivamente pelo `onChange`, exige interação real e dois valores válidos, reinicia a cada tecla, exibe contagem regressiva de 4 a 1 segundo e mantém o botão de confirmação imediata e o offset mobile de 92px. Testes e build aprovados.
