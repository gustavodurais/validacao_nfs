pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.12.313/pdf.worker.min.js';

        // Função global para toggle debug
        function toggleDebug() {
            const debugContent = document.getElementById('debugContent');
            debugContent.style.display = debugContent.style.display === 'none' ? 'block' : 'none';
        }

        // CNPJs de tomador que devem ser ignorados
        const TOMADOR_CNPJS = ['02457533000122', '02457533000203'];

        // === MODIFICADO: Padrões prioritários para Código de Verificação (mais específicos) ===
        const codigoVerificacaoPriorityPatterns = [
            { regex: /C[óo]digo de Verifica[çc][aã]o da NFS-e?[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Código de Verificação da NFS-e' },
            { regex: /C[óo]digo de Verifica[çc][aã]o da NFS[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Código de Verificação da NFS' },
            { regex: /C[óo]digo de Verifica[çc][aã]o[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Código de Verificação' },
            { regex: /C[óo]digo de Autenticidade[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Código de Autenticidade' },
            { regex: /C[óo]digo Autenticidade[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Código Autenticidade' },
            { regex: /Verifica[çc][aã]o[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Verificação' },
            { regex: /CV[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão CV' },
            { regex: /Autenticidade[\s:]*([A-Z0-9.-]{5,})(?:\s|$)/i, key: 'codigoVerificacao', method: 'Padrão Autenticidade' }
        ];

        // === MODIFICADO: Padrões para Chave de Acesso (secundários) - já tem 44 dígitos fixos ===
        const chaveAcessoPatterns = [
            { regex: /Chave de Acesso da NFS-e[\s:]*([0-9]{44})/i, key: 'codigoVerificacao', method: 'Padrão Chave de Acesso da NFS-e' },
            { regex: /Chave de Acesso da NFS[\s:]*([0-9]{44})/i, key: 'codigoVerificacao', method: 'Padrão Chave de Acesso da NFS' },
            { regex: /Chave de Acesso[\s:]*([0-9]{44})/i, key: 'codigoVerificacao', method: 'Padrão Chave de Acesso' }
        ];

        // === MODIFICADO: Função para validar código de verificação com lista de exceções ===
        function isValidCodigoVerificacao(codigo) {
            if (!codigo) return false;
            
            // Remove espaços em branco
            const cleaned = codigo.trim();
            
            // Deve ter pelo menos 5 caracteres
            if (cleaned.length < 5) return false;
            
            // Deve conter apenas letras, números, pontos ou hífens
            if (!/^[A-Z0-9.-]+$/i.test(cleaned)) return false;
            
            // Lista de palavras a serem ignoradas (exceções)
            const palavrasIgnoradas = [
                'desta', 'esta', 'essa', 'aquele', 'aquela', 'disso', 'disto',
                'autenticidade', 'verificada', 'verificação', 'portal', 'nacional',
                'leitura', 'codigo', 'consulta', 'pela', 'pelo'
            ];
            
            // Se o código for uma palavra a ser ignorada, retorna falso
            if (palavrasIgnoradas.includes(cleaned.toLowerCase())) {
                return false;
            }
            
            return true;
        }

        // === NOVO: Função para tratamento específico de NFS-e MEI ===
        function processarNFSEmei(text, result, debugInfo) {
            // Verifica se é uma NFS-e MEI pelo texto característico
            const isMEI = text.includes('Microempreendedor Individual') || 
                        text.includes('MEI') ||
                        text.includes('autenticidade desta NFS-e pode ser verificada');
            
            if (isMEI) {
                debugInfo.push('Detectada NFS-e de Microempreendedor Individual (MEI)');
                
                // Padrão específico para chave de acesso de MEI (44 dígitos)
                const chaveAcessoMEI = text.match(/chave de acesso[\s:]*([0-9]{44})/i);
                if (chaveAcessoMEI && chaveAcessoMEI[1]) {
                    result.codigoVerificacao = chaveAcessoMEI[1].trim();
                    result.method = 'Padrão MEI - Chave de Acesso';
                    debugInfo.push(`Chave de Acesso MEI encontrada: ${chaveAcessoMEI[1].trim()}`);
                    return true;
                }
            }
            
            return false;
        }

        // === NOVA FUNÇÃO: Extrair CNPJs únicos no formato específico para Ji-Paraná ===
        function extractUniqueCnpjsFromText(text) {
            const cnpjRegex = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g;
            const cnpjs = text.match(cnpjRegex) || [];
            
            // Remover duplicatas mantendo a ordem
            const uniqueCnpjs = [];
            cnpjs.forEach(cnpj => {
                if (!uniqueCnpjs.includes(cnpj)) {
                    uniqueCnpjs.push(cnpj);
                }
            });
            
            return uniqueCnpjs;
        }

        // === NOVA FUNÇÃO: Processamento específico para Ji-Paraná ===
        function processarJiparana(text, result, debugInfo) {
            // Verificar se é Ji-Paraná pelo texto ou nome do arquivo
            const isJiparana = text.includes('Ji-Paraná') || 
                              text.includes('JI-PARANÁ') || 
                              text.includes('JIPARANA') ||
                              (result.fileName && result.fileName.toLowerCase().includes('ji-paraná'));
            
            if (isJiparana) {
                debugInfo.push('Detectado município de Ji-Paraná - aplicando lógica específica para CNPJs');
                
                // Extrair CNPJs únicos no formato específico
                const uniqueCnpjs = extractUniqueCnpjsFromText(text);
                debugInfo.push(`CNPJs encontrados no formato XX.XXX.XXX/XXXX-XX: ${uniqueCnpjs.join(', ')}`);
                
                if (uniqueCnpjs.length >= 2) {
                    // Identificar tomador e prestador
                    let tomadorCnpj = null;
                    let prestadorCnpj = null;
                    
                    for (const cnpj of uniqueCnpjs) {
                        const cnpjNormalized = normalizeCnpjCpf(cnpj);
                        
                        if (cnpjNormalized === '02457533000122' || cnpjNormalized === '02457533000203') {
                            tomadorCnpj = cnpj;
                        } else {
                            prestadorCnpj = cnpj;
                        }
                    }
                    
                    // Se encontrou ambos, atribuir
                    if (tomadorCnpj && prestadorCnpj) {
                        result.cnpjTomador = tomadorCnpj;
                        result.cnpjPrestador = prestadorCnpj;
                        result.method = "Padrão Ji-Paraná - CNPJs por formato específico";
                        debugInfo.push(`Tomador identificado: ${tomadorCnpj}`);
                        debugInfo.push(`Prestador identificado: ${prestadorCnpj}`);
                        
                        // Determinar filial baseada no CNPJ do tomador
                        const cnpjNormalized = normalizeCnpjCpf(tomadorCnpj);
                        if (cnpjNormalized === '02457533000122') {
                            result.filial = 'Filial 1';
                        } else if (cnpjNormalized === '02457533000203') {
                            result.filial = 'Filial 2';
                        }
                        
                        return true;
                    } else if (tomadorCnpj && !prestadorCnpj) {
                        // Apenas tomador encontrado
                        result.cnpjTomador = tomadorCnpj;
                        result.method = "Padrão Ji-Paraná - Apenas Tomador identificado";
                        debugInfo.push(`Tomador identificado: ${tomadorCnpj}`);
                        
                        // Determinar filial
                        const cnpjNormalized = normalizeCnpjCpf(tomadorCnpj);
                        if (cnpjNormalized === '02457533000122') {
                            result.filial = 'Filial 1';
                        } else if (cnpjNormalized === '02457533000203') {
                            result.filial = 'Filial 2';
                        }
                        
                        return true;
                    }
                } else if (uniqueCnpjs.length === 1) {
                    // Apenas um CNPJ encontrado - verificar se é tomador
                    const cnpjNormalized = normalizeCnpjCpf(uniqueCnpjs[0]);
                    if (cnpjNormalized === '02457533000122' || cnpjNormalized === '02457533000203') {
                        result.cnpjTomador = uniqueCnpjs[0];
                        result.method = "Padrão Ji-Paraná - Apenas Tomador identificado";
                        debugInfo.push(`Tomador identificado: ${uniqueCnpjs[0]}`);
                        
                        // Determinar filial
                        if (cnpjNormalized === '02457533000122') {
                            result.filial = 'Filial 1';
                        } else if (cnpjNormalized === '02457533000203') {
                            result.filial = 'Filial 2';
                        }
                        
                        return true;
                    } else {
                        // É provavelmente o prestador
                        result.cnpjPrestador = uniqueCnpjs[0];
                        result.method = "Padrão Ji-Paraná - Apenas Prestador identificado";
                        debugInfo.push(`Prestador identificado: ${uniqueCnpjs[0]}`);
                        return true;
                    }
                } else {
                    debugInfo.push('Nenhum CNPJ no formato específico encontrado para Ji-Paraná');
                }
            }
            
            return false;
        }

        // Função para determinar a filial baseada no CNPJ do tomador - MELHORADA
        function determinarFilial(cnpjTomador, cnpjPrestador, fileName) {
            // Primeiro, tentar pelo CNPJ do tomador
            if (cnpjTomador) {
                const cnpjTomadorNormalized = normalizeCnpjCpf(cnpjTomador);

                if (cnpjTomadorNormalized === '02457533000122') {
                    return 'Filial 1';
                } else if (cnpjTomadorNormalized === '02457533000203') {
                    return 'Filial 2';
                }
            }

            // Se não encontrou pelo tomador, tentar pelo CNPJ do prestador
            if (cnpjPrestador) {
                const cnpjPrestadorNormalized = normalizeCnpjCpf(cnpjPrestador);

                // Verificar se o CNPJ do prestador é na verdade um CNPJ de tomador
                if (cnpjPrestadorNormalized === '02457533000122') {
                    return 'Filial 1';
                } else if (cnpjPrestadorNormalized === '02457533000203') {
                    return 'Filial 2';
                }
            }

            // Tentar identificar pelo nome do arquivo ou outras pistas
            if (fileName) {
                const fileNameLower = fileName.toLowerCase();
                if (fileNameLower.includes('filial1') || fileNameLower.includes('matriz')) {
                    return 'Filial 1';
                } else if (fileNameLower.includes('filial2')) {
                    return 'Filial 2';
                } else if (fileNameLower.includes('joinville')) {
                    // Para Joinville, tentar identificar pelo CNPJ do tomador que já foi extraído
                    if (cnpjTomador) {
                        const cnpjTomadorNormalized = normalizeCnpjCpf(cnpjTomador);
                        if (cnpjTomadorNormalized === '02457533000122') {
                            return 'Filial 1';
                        } else if (cnpjTomadorNormalized === '02457533000203') {
                            return 'Filial 2';
                        }
                    }
                } else if (fileNameLower.includes('barueri')) {
                    // Para Barueri, tentar identificar pelo CNPJ do tomador
                    if (cnpjTomador) {
                        const cnpjTomadorNormalized = normalizeCnpjCpf(cnpjTomador);
                        if (cnpjTomadorNormalized === '02457533000122') {
                            return 'Filial 1';
                        } else if (cnpjTomadorNormalized === '02457533000203') {
                            return 'Filial 2';
                        }
                    }
                } else if (fileNameLower.includes('curitiba')) {
                    // Para Curitiba, tentar identificar pelo CNPJ do tomador
                    if (cnpjTomador) {
                        const cnpjTomadorNormalized = normalizeCnpjCpf(cnpjTomador);
                        if (cnpjTomadorNormalized === '02457533000122') {
                            return 'Filial 1';
                        } else if (cnpjTomadorNormalized === '02457533000203') {
                            return 'Filial 2';
                        }
                    }
                } else if (fileNameLower.includes('ji-paraná') || fileNameLower.includes('ji-parana')) {
                    // Para Ji-Paraná, tentar identificar pelo CNPJ do tomador
                    if (cnpjTomador) {
                        const cnpjTomadorNormalized = normalizeCnpjCpf(cnpjTomador);
                        if (cnpjTomadorNormalized === '02457533000122') {
                            return 'Filial 1';
                        } else if (cnpjTomadorNormalized === '02457533000203') {
                            return 'Filial 2';
                        }
                    }
                }
            }

            return '???';
        }

        // Função para remover zeros à esquerda - MELHORADA
        function removeLeadingZeros(str) {
            if (!str) return '';

            // Se encontrar uma sequência de 4 ou mais zeros consecutivos, 
            // considerar apenas os números após o último zero da sequência
            const regex = /0{4,}/;
            const match = regex.exec(str);

            if (match) {
                return str.substring(match.index + match[0].length);
            }

            // Caso contrário, remover todos os zeros à esquerda
            return str.replace(/^0+/, '');
        }

        // Função para normalizar CNPJ/CPF (remover caracteres não numéricos) - MELHORADA
        function normalizeCnpjCpf(value) {
            if (!value) return '';

            // Remover todos os caracteres não numéricos
            let normalized = value.toString().replace(/[^\d]/g, '');

            // Se tiver 14 dígitos (CNPJ) ou 11 dígitos (CPF), retornar
            if (normalized.length === 14 || normalized.length === 11) {
                return normalized;
            }

            // Caso contrário, pode ser um formato diferente, tentar extrair apenas números
            return normalized;
        }

        // Função para normalizar valores monetários - CORRIGIDA
        function normalizeCurrencyValue(value) {
            if (!value) return '0.00';

            // Converter para string
            let valueStr = value.toString().trim();

            // Remover qualquer caractere que não seja dígito, vírgula, ponto ou sinal negativo
            valueStr = valueStr.replace(/[^\d,.-]/g, '');

            // Verificar se é negativo
            const isNegative = valueStr.includes('-');
            valueStr = valueStr.replace(/-/g, '');

            // Se não há separadores decimais, tratar como inteiro
            if (!valueStr.includes(',') && !valueStr.includes('.')) {
                return (isNegative ? '-' : '') + valueStr + '.00';
            }

            // Verificar qual é o separador decimal (última vírgula ou ponto)
            const lastComma = valueStr.lastIndexOf(',');
            const lastDot = valueStr.lastIndexOf('.');
            const decimalSeparatorIndex = Math.max(lastComma, lastDot);

            // Parte decimal (após o último separador)
            let decimalPart = valueStr.substring(decimalSeparatorIndex + 1);

            // Parte inteira (antes do último separador)
            let integerPart = valueStr.substring(0, decimalSeparatorIndex);

            // Remover todos os separadores de milhar da parte inteira
            integerPart = integerPart.replace(/[.,]/g, '');

            // Garantir que a parte decimal tenha 2 dígitos
            if (decimalPart.length === 0) {
                decimalPart = '00';
            } else if (decimalPart.length === 1) {
                decimalPart = decimalPart + '0';
            } else if (decimalPart.length > 2) {
                decimalPart = decimalPart.substring(0, 2);
            }

            // Juntar tudo
            const result = integerPart + '.' + decimalPart;
            return (isNegative ? '-' : '') + result;
        }

        // Função para extrair e normalizar número da nota - MELHORADA para Joinville
        function extractAndNormalizeNotaNumber(text) {
            if (!text) return '';

            // Padrão específico para Joinville: "00000537310 / A1"
            const joinvillePattern = /(\d{10,})\s*\/\s*[A-Za-z0-9]+/;
            const joinvilleMatch = text.match(joinvillePattern);
            if (joinvilleMatch && joinvilleMatch[1]) {
                return removeLeadingZeros(joinvilleMatch[1]);
            }

            // Padrão para "Número / Série 00000537310 / A1"
            const numeroSeriePattern = /N[uú]mero\s*\/\s*S[ée]rie[\s:]*([0-9]+)\s*\/\s*[A-Za-z0-9]+/i;
            const numeroSerieMatch = text.match(numeroSeriePattern);
            if (numeroSerieMatch && numeroSerieMatch[1]) {
                return removeLeadingZeros(numeroSerieMatch[1]);
            }

            // Outros padrões existentes...
            const patterns = [
                /N[uú]mero da NFS-e[\s:]*([0-9]+)/i,
                /NFS-e?[\s:]*([0-9]+)/i,
                /Nota Fiscal[\s:]*([0-9]+)/i,
                /N[uú]mero[\s:]*([0-9]+)/i,
                /Numero[\s:]*([0-9]+)/i
            ];

            for (const pattern of patterns) {
                const match = text.match(pattern);
                if (match && match[1]) {
                    return removeLeadingZeros(match[1]);
                }
            }

            return '';
        }

        document.addEventListener('DOMContentLoaded', function () {

            const sidebar = document.getElementById('sidebar');
            const sidebarToggle = document.getElementById('sidebarToggle');
            const sidebarClose = document.getElementById('sidebarClose');
            const sidebarOverlay = document.getElementById('sidebarOverlay');

            function openSidebar() {
                sidebar.classList.add('open');
                sidebarOverlay.classList.add('show');
                document.body.classList.add('sidebar-open');
            }

            function closeSidebar() {
                sidebar.classList.remove('open');
                sidebarOverlay.classList.remove('show');
                document.body.classList.remove('sidebar-open');
            }

            sidebarToggle.addEventListener('click', openSidebar);
            sidebarClose.addEventListener('click', closeSidebar);
            sidebarOverlay.addEventListener('click', closeSidebar);

            // Fechar sidebar com ESC key
            document.addEventListener('keydown', function(e) {
                if (e.key === 'Escape' && sidebar.classList.contains('open')) {
                    closeSidebar();
                }
            });
            
            // Element references
            const prefeituraFilesInput = document.getElementById('prefeituraFiles');
            const planilhaFileInput = document.getElementById('planilhaFile');
            const prefeituraFileList = document.getElementById('prefeituraFileList');
            const planilhaFileInfo = document.getElementById('planilhaFileInfo');
            const processButton = document.getElementById('processButton');
            const resultsContainer = document.getElementById('resultsContainer');
            const progressBar = document.getElementById('progressBar');
            const resultsCount = document.getElementById('resultsCount');
            const noResults = document.getElementById('noResults');
            const detailView = document.getElementById('detailView');
            const closeDetail = document.getElementById('closeDetail');
            const processingAlert = document.getElementById('processingAlert');
            const debugMode = document.getElementById('debugMode');
            const configureColumnsBtn = document.getElementById('configureColumnsBtn');
            const columnMappingSection = document.getElementById('columnMappingSection');
            const columnMappingModal = new bootstrap.Modal(document.getElementById('columnMappingModal'));
            const saveColumnMappingBtn = document.getElementById('saveColumnMapping');
            const filterButtons = document.querySelectorAll('.filter-buttons .btn');

            // Stats elements
            const statsMatch = document.getElementById('statsMatch');
            const statsMismatch = document.getElementById('statsMismatch');
            const statsMissing = document.getElementById('statsMissing');
            const statsTotal = document.getElementById('statsTotal');

            // Config elements
            const addNumeroTag = document.getElementById('addNumeroTag');
            const addCnpjTag = document.getElementById('addCnpjTag');
            const addValorTag = document.getElementById('addValorTag');
            const addDataTag = document.getElementById('addDataTag');
            const addCodigoTag = document.getElementById('addCodigoTag');
            const addTomadorTag = document.getElementById('addTomadorTag');
            const applyConfig = document.getElementById('applyConfig');
            const toleranceValue = document.getElementById('toleranceValue');

            // Column mapping elements
            const numeroColumn = document.getElementById('numeroColumn');
            const cnpjColumn = document.getElementById('cnpjColumn');
            const valorColumn = document.getElementById('valorColumn');
            const dataColumn = document.getElementById('dataColumn');
            const codigoColumn = document.getElementById('codigoColumn');
            const filialColumn = document.getElementById('filialColumn');

            let prefeituraFiles = [];
            let planilhaFile = null;
            let processedData = [];
            let prefeituraData = [];
            let planilhaData = [];
            let planilhaHeaders = [];
            let currentFilter = 'all';

            // Configurações de tags - carregar do localStorage se disponível
            let tagConfig = JSON.parse(localStorage.getItem('tagConfig')) || {
                numero: ['Numero', 'Número', 'Número / Série'],
                cnpj: ['Cnpj', 'PrestadorCnpj', 'CnpjPrestador'],
                valor: ['ValorLiquidoNfse', 'ValorLiquido', 'Valor Total da Nota'],
                data: ['DataEmissao', 'Data'],
                codigo: ['CodigoVerificacao', 'Identificador', 'Código de Autenticidade', 'Codigo de Autenticidade'],
                tomador: ['TomadorCnpj', 'CnpjTomador']
            };

            // Configurações de mapeamento de colunas
            let columnMapping = JSON.parse(localStorage.getItem('columnMapping')) || {
                numero: '',
                cnpj: '',
                valor: '',
                data: '',
                codigo: '',
                filial: ''
            };

            let config = JSON.parse(localStorage.getItem('appConfig')) || {
                tolerance: 0.10,
                debugMode: false
            };

            // Inicialização
            toleranceValue.value = config.tolerance;
            debugMode.checked = config.debugMode || false;
            updatePrefeituraFileList();
            planilhaFileInfo.innerHTML = '<p class="text-muted">Nenhum arquivo selecionado</p>';
            initializeTagInputs();
            initializeTagEvents();
            initializeFilterEvents();

            // Event listeners para upload de arquivos
            prefeituraFilesInput.addEventListener('change', function (e) {
                prefeituraFiles = Array.from(e.target.files);
                updatePrefeituraFileList();
            });

            planilhaFileInput.addEventListener('change', function (e) {
                if (e.target.files.length > 0) {
                    planilhaFile = e.target.files[0];
                    planilhaFileInfo.innerHTML = `
                        <div class="d-flex align-items-center">
                            <i class="fas fa-file-excel text-success me-2"></i>
                            <span class="file-name">${planilhaFile.name}</span>
                            <span class="badge bg-secondary ms-2">${formatFileSize(planilhaFile.size)}</span>
                        </div>
                    `;

                    // Mostrar botão para configurar mapeamento
                    columnMappingSection.style.display = 'block';

                    // Carregar cabeçalhos da planilha para o modal
                    loadPlanilhaHeaders();
                }
            });

            // Botão para configurar mapeamento de colunas
            configureColumnsBtn.addEventListener('click', function () {
                columnMappingModal.show();
            });

            // Botão para salvar mapeamento de colunas
            saveColumnMappingBtn.addEventListener('click', function () {
                columnMapping.numero = numeroColumn.value;
                columnMapping.cnpj = cnpjColumn.value;
                columnMapping.valor = valorColumn.value;
                columnMapping.data = dataColumn.value;
                columnMapping.codigo = codigoColumn.value;
                columnMapping.filial = filialColumn.value;

                // Salvar no localStorage
                localStorage.setItem('columnMapping', JSON.stringify(columnMapping));

                columnMappingModal.hide();
                alert('Mapeamento de colunas salvo com sucesso!');
            });

            // Botão de processamento
            processButton.addEventListener('click', function () {
                if (prefeituraFiles.length === 0 || !planilhaFile) {
                    alert('Por favor, faça upload de ambos os arquivos antes de processar.');
                    return;
                }

                // Verificar se o mapeamento de colunas foi configurado
                if (!columnMapping.numero || !columnMapping.cnpj || !columnMapping.valor || !columnMapping.data) {
                    alert('Por favor, configure o mapeamento das colunas da planilha antes de processar.');
                    return;
                }

                processComparison();
            });

            // Fechar visualização de detalhes
            closeDetail.addEventListener('click', function () {
                detailView.style.display = 'none';
            });

            // Modo debug
            debugMode.addEventListener('change', function () {
                config.debugMode = this.checked;
                localStorage.setItem('appConfig', JSON.stringify(config));
            });

            // Inicializar eventos dos filtros
            function initializeFilterEvents() {
                filterButtons.forEach(button => {
                    button.addEventListener('click', function () {
                        // Remover classe active de todos os botões do mesmo grupo
                        const group = this.closest('.btn-group');
                        group.querySelectorAll('.btn').forEach(btn => {
                            btn.classList.remove('active');
                        });

                        // Adicionar classe active ao botão clicado
                        this.classList.add('active');

                        // Aplicar filtro
                        currentFilter = this.getAttribute('data-filter');
                        applyFilter();
                    });
                });
            }

            // Aplicar filtro aos resultados
            function applyFilter() {
                const rows = document.querySelectorAll('#resultsContainer tr');
                let visibleCount = 0;

                rows.forEach(row => {
                    const status = row.getAttribute('data-status');
                    const source = row.getAttribute('data-source');
                    let show = false;

                    if (currentFilter === 'all') {
                        show = true;
                    } else if (currentFilter === 'prefeitura') {
                        show = source === 'prefeitura';
                    } else if (currentFilter === 'planilha') {
                        show = source === 'planilha';
                    } else if (currentFilter === 'match') {
                        show = status === 'match';
                    } else if (currentFilter === 'mismatch') {
                        show = status === 'mismatch';
                    } else if (currentFilter === 'missing') {
                        show = status === 'missing' || status === 'missing_prefeitura';
                    }

                    row.style.display = show ? '' : 'none';
                    if (show) visibleCount++;
                });

                // Atualizar contador
                resultsCount.textContent = `${visibleCount} notas (filtradas)`;
            }

            // Carregar cabeçalhos da planilha
            function loadPlanilhaHeaders() {
                const reader = new FileReader();

                reader.onload = function (e) {
                    try {
                        const data = e.target.result;
                        let parsedData;

                        if (planilhaFile.name.endsWith('.csv')) {
                            parsedData = Papa.parse(data, {
                                header: true,
                                preview: 1
                            });
                            planilhaHeaders = Object.keys(parsedData.data[0] || {});
                        } else if (planilhaFile.name.endsWith('.xlsx') || planilhaFile.name.endsWith('.xls')) {
                            const workbook = XLSX.read(data, { type: 'binary' });
                            const firstSheet = workbook.SheetNames[0];
                            const worksheet = workbook.Sheets[firstSheet];
                            parsedData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
                            planilhaHeaders = parsedData[0] || [];
                        }

                        // Preencher dropdowns no modal
                        populateColumnDropdowns();

                        // Carregar mapeamento salvo se existir
                        loadSavedColumnMapping();

                    } catch (error) {
                        console.error('Erro ao carregar cabeçalhos da planilha:', error);
                        alert('Erro ao carregar a planilha. Verifique se o arquivo está no formato correto.');
                    }
                };

                if (planilhaFile.name.endsWith('.csv')) {
                    reader.readAsText(planilhaFile);
                } else {
                    reader.readAsBinaryString(planilhaFile);
                }
            }

            // Preencher dropdowns de colunas
            function populateColumnDropdowns() {
                const dropdowns = [numeroColumn, cnpjColumn, valorColumn, dataColumn, codigoColumn, filialColumn];

                dropdowns.forEach(dropdown => {
                    // Limpar opções existentes (exceto a primeira)
                    while (dropdown.options.length > 1) {
                        dropdown.remove(1);
                    }

                    // Adicionar opções com os cabeçalhos
                    planilhaHeaders.forEach(header => {
                        if (header && header.trim() !== '') {
                            const option = document.createElement('option');
                            option.value = header;
                            option.textContent = header;
                            dropdown.appendChild(option);
                        }
                    });
                });
            }

            // Carregar mapeamento salvo
            function loadSavedColumnMapping() {
                if (columnMapping.numero) numeroColumn.value = columnMapping.numero;
                if (columnMapping.cnpj) cnpjColumn.value = columnMapping.cnpj;
                if (columnMapping.valor) valorColumn.value = columnMapping.valor;
                if (columnMapping.data) dataColumn.value = columnMapping.data;
                if (columnMapping.codigo) codigoColumn.value = columnMapping.codigo;
                if (columnMapping.filial) filialColumn.value = columnMapping.filial;
            }

            // Inicializar inputs de tags com valores salvos
            function initializeTagInputs() {
                const containers = {
                    numero: 'numeroTagsContainer',
                    cnpj: 'cnpjTagsContainer',
                    valor: 'valorTagsContainer',
                    data: 'dataTagsContainer',
                    codigo: 'codigoTagsContainer',
                    tomador: 'tomadorTagsContainer'
                };

                for (const [key, containerId] of Object.entries(containers)) {
                    const container = document.getElementById(containerId);
                    container.innerHTML = '';

                    tagConfig[key].forEach(tag => {
                        const tagElement = createTagElement(tag);
                        container.appendChild(tagElement);
                    });
                }
            }

            // Criar elemento de tag
            function createTagElement(value = '') {
                const tagItem = document.createElement('div');
                tagItem.className = 'tag-item';
                tagItem.innerHTML = `
                    <input type="text" class="form-control tag-input" value="${value}" placeholder="Nome da tag">
                    <button class="btn btn-sm btn-link btn-remove-tag"><i class="fas fa-times"></i></button>
                `;
                return tagItem;
            }

            // Inicializar eventos das tags
            function initializeTagEvents() {
                // Event listeners para adicionar tags
                addNumeroTag.addEventListener('click', () => addTag('numeroTagsContainer'));
                addCnpjTag.addEventListener('click', () => addTag('cnpjTagsContainer'));
                addValorTag.addEventListener('click', () => addTag('valorTagsContainer'));
                addDataTag.addEventListener('click', () => addTag('dataTagsContainer'));
                addCodigoTag.addEventListener('click', () => addTag('codigoTagsContainer'));
                addTomadorTag.addEventListener('click', () => addTag('tomadorTagsContainer'));

                // Event listeners para remover tags existentes
                document.querySelectorAll('.btn-remove-tag').forEach(btn => {
                    btn.addEventListener('click', function () {
                        const container = this.closest('.config-tags');
                        const tagItems = container.querySelectorAll('.tag-item');

                        if (tagItems.length > 1) {
                            this.closest('.tag-item').remove();
                        } else {
                            alert('Cada campo deve ter pelo menos uma tag.');
                        }
                    });
                });

                // Aplicar configurações
                applyConfig.addEventListener('click', function () {
                    // Coletar tags dos inputs
                    tagConfig.numero = Array.from(document.querySelectorAll('#numeroTagsContainer .tag-input')).map(input => input.value.trim()).filter(tag => tag !== '');
                    tagConfig.cnpj = Array.from(document.querySelectorAll('#cnpjTagsContainer .tag-input')).map(input => input.value.trim()).filter(tag => tag !== '');
                    tagConfig.valor = Array.from(document.querySelectorAll('#valorTagsContainer .tag-input')).map(input => input.value.trim()).filter(tag => tag !== '');
                    tagConfig.data = Array.from(document.querySelectorAll('#dataTagsContainer .tag-input')).map(input => input.value.trim()).filter(tag => tag !== '');
                    tagConfig.codigo = Array.from(document.querySelectorAll('#codigoTagsContainer .tag-input')).map(input => input.value.trim()).filter(tag => tag !== '');
                    tagConfig.tomador = Array.from(document.querySelectorAll('#tomadorTagsContainer .tag-input')).map(input => input.value.trim()).filter(tag => tag !== '');

                    config.tolerance = parseFloat(toleranceValue.value);
                    config.debugMode = debugMode.checked;

                    // Salvar no localStorage
                    localStorage.setItem('tagConfig', JSON.stringify(tagConfig));
                    localStorage.setItem('appConfig', JSON.stringify(config));

                    alert('Configurações aplicadas e salvas com sucesso!');
                });
            }

            // Adicionar tag
            function addTag(containerId) {
                const container = document.getElementById(containerId);
                const newTag = createTagElement();
                container.appendChild(newTag);

                // Adicionar event listener para remover tag
                newTag.querySelector('.btn-remove-tag').addEventListener('click', function () {
                    const tagItems = container.querySelectorAll('.tag-item');
                    if (tagItems.length > 1) {
                        container.removeChild(newTag);
                    } else {
                        alert('Cada campo deve ter pelo menos uma tag.');
                    }
                });
            }

            // Atualizar lista de arquivos da prefeitura
            function updatePrefeituraFileList() {
                prefeituraFileList.innerHTML = '';
                if (prefeituraFiles.length === 0) {
                    prefeituraFileList.innerHTML = '<p class="text-muted">Nenhum arquivo selecionado</p>';
                    return;
                }

                prefeituraFiles.forEach((file, index) => {
                    let icon, color;

                    if (file.name.endsWith('.pdf')) {
                        icon = 'fa-file-pdf';
                        color = 'text-danger';
                    } else if (file.name.endsWith('.xml')) {
                        icon = 'fa-file-code';
                        color = 'text-info';
                    } else {
                        icon = 'fa-file';
                        color = 'text-secondary';
                    }

                    const fileElement = document.createElement('div');
                    fileElement.className = 'd-flex align-items-center justify-content-between mb-2';
                    fileElement.innerHTML = `
                        <div class="d-flex align-items-center">
                            <i class="fas ${icon} ${color} me-2"></i>
                            <span class="file-name">${file.name}</span>
                        </div>
                        <span class="badge bg-secondary">${formatFileSize(file.size)}</span>
                    `;
                    prefeituraFileList.appendChild(fileElement);
                });
            }

            // Formatar tamanho do arquivo
            function formatFileSize(bytes) {
                if (bytes < 1024) return bytes + ' bytes';
                else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
                else return (bytes / 1048576).toFixed(1) + ' MB';
            }

            // Função para normalizar datas
            function normalizeDate(dateString) {
                if (!dateString) return '';

                // Se já está no formato aaaa-mm-dd
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
                    return dateString;
                }

                // Se está no formato aaaa-mm-ddThh:mm:ss
                if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(dateString)) {
                    return dateString.split('T')[0];
                }

                // Se está no formato dd/mm/aaaa (comum em PDFs brasileiros)
                if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateString)) {
                    const parts = dateString.split('/');
                    return `${parts[2]}-${parts[1]}-${parts[0]}`;
                }

                // Tentar converter outros formatos
                const date = new Date(dateString);
                if (!isNaN(date.getTime())) {
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const day = String(date.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                }

                // Se não conseguir converter, retorna o original
                return dateString;
            }

            // Processar comparação
            async function processComparison() {
                // Reiniciar UI
                resultsContainer.innerHTML = '';
                progressBar.style.width = '0%';
                progressBar.classList.add('progress-bar-animated');
                noResults.style.display = 'block';
                detailView.style.display = 'none';
                processingAlert.style.display = 'block';

                try {
                    // Processar arquivos da prefeitura
                    progressBar.style.width = '30%';
                    await processPrefeituraFiles();

                    // Processar planilha
                    progressBar.style.width = '60%';
                    await processPlanilhaFile();

                    // Realizar comparação
                    progressBar.style.width = '80%';
                    compareData();

                    // Finalizar
                    progressBar.style.width = '100%';
                    setTimeout(() => {
                        progressBar.classList.remove('progress-bar-animated');
                        processingAlert.style.display = 'none';
                        noResults.style.display = 'none';
                    }, 500);
                } catch (error) {
                    console.error("Erro no processamento:", error);
                    alert("Ocorreu um erro durante o processamento. Verifique o console para mais detalhes.");
                    progressBar.classList.remove('progress-bar-animated');
                    processingAlert.style.display = 'none';
                }
            }

            // Processar arquivos da prefeitura
            async function processPrefeituraFiles() {
                prefeituraData = [];

                for (const file of prefeituraFiles) {
                    try {
                        if (file.name.endsWith('.xml')) {
                            const data = await parseXMLFile(file);
                            data.forEach(item => {
                                item.fileType = 'XML';
                                item.fileName = file.name;
                                // Remover zeros à esquerda do número para comparação (com a nova lógica)
                                if (item.numero) {
                                    item.numeroNormalized = removeLeadingZeros(item.numero);
                                }
                                // Normalizar CNPJ (remover caracteres não numéricos)
                                if (item.cnpjPrestador) {
                                    item.cnpjNormalized = normalizeCnpjCpf(item.cnpjPrestador);
                                }
                                // Normalizar valor (com a nova lógica)
                                if (item.valorLiquido) {
                                    item.valorLiquido = parseFloat(normalizeCurrencyValue(item.valorLiquido));
                                }
                            });
                            prefeituraData.push(...data);
                        } else if (file.name.endsWith('.pdf')) {
                            const data = await parsePDFFile(file);
                            data.forEach(item => {
                                item.fileType = 'PDF';
                                item.fileName = file.name;
                                // Remover zeros à esquerda do número para comparação (com a nova lógica)
                                if (item.numero) {
                                    item.numeroNormalized = removeLeadingZeros(item.numero);
                                }
                                // Normalizar CNPJ (remover caracteres não numéricos)
                                if (item.cnpjPrestador) {
                                    item.cnpjNormalized = normalizeCnpjCpf(item.cnpjPrestador);
                                }
                                // Normalizar valor (com a nova lógica)
                                if (item.valorLiquido) {
                                    item.valorLiquido = parseFloat(normalizeCurrencyValue(item.valorLiquido));
                                }
                            });
                            prefeituraData.push(...data);
                        }
                    } catch (error) {
                        console.error(`Erro ao processar arquivo ${file.name}:`, error);
                    }
                }

                return prefeituraData;
            }

            // Analisar arquivo XML - CORRIGIDA para identificar filial pelos CNPJs
            function parseXMLFile(file) {
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();

                    reader.onload = function (e) {
                        try {
                            const rawXmlText = e.target.result; // Salvar o texto completo do XML
                            const parser = new DOMParser();
                            const xmlDoc = parser.parseFromString(rawXmlText, "text/xml");

                            // Extrair dados do XML usando as tags configuradas
                            const numero = findXmlValue(xmlDoc, tagConfig.numero);
                            let cnpjPrestador = findXmlValue(xmlDoc, tagConfig.cnpj);
                            const valorLiquido = findXmlValue(xmlDoc, tagConfig.valor);
                            const dataEmissao = findXmlValue(xmlDoc, tagConfig.data);
                            // === MODIFICADO: Nova lógica de prioridade para XML com validação ===
                            // Buscar primeiro por tags de Código de Verificação, depois por Chave de Acesso
                            let codigoVerificacao = null;

                            // Tags prioritárias para Código de Verificação
                            const codigoPriorityTags = tagConfig.codigo.filter(tag => 
                                !tag.toLowerCase().includes('chave de acesso')
                            );

                            // Tags para Chave de Acesso (secundárias)
                            const chaveAcessoTags = tagConfig.codigo.filter(tag => 
                                tag.toLowerCase().includes('chave de acesso')
                            );

                            // Primeiro busca pelas tags prioritárias
                            codigoVerificacao = findXmlValue(xmlDoc, codigoPriorityTags);
                            
                            // Valida o código encontrado
                            if (codigoVerificacao && !isValidCodigoVerificacao(codigoVerificacao)) {
                                codigoVerificacao = null;
                            }

                            // Se não encontrou, busca pelas tags de Chave de Acesso
                            if (!codigoVerificacao) {
                                const chaveAcesso = findXmlValue(xmlDoc, chaveAcessoTags);
                                if (chaveAcesso && isValidCodigoVerificacao(chaveAcesso)) {
                                    codigoVerificacao = chaveAcesso;
                                }
                            }
                            // VERIFICAR FILIAL PELOS CNPJs NO TEXTO COMPLETO DO XML - CORREÇÃO PRINCIPAL
                            let filial = '???';

                            // Verificar se o CNPJ da Filial 1 está em qualquer lugar do XML
                            if (rawXmlText.includes('02457533000122') || rawXmlText.includes('02.457.533/0001-22')) {
                                filial = 'Filial 1';
                            }
                            // Verificar se o CNPJ da Filial 2 está em qualquer lugar do XML  
                            else if (rawXmlText.includes('02457533000203') || rawXmlText.includes('02.457.533/0002-03')) {
                                filial = 'Filial 2';
                            }
                            // Se não encontrou pelos CNPJs no texto, usar a lógica anterior como fallback
                            else {
                                filial = determinarFilial(cnpjTomador, cnpjPrestador, file.name);
                            }

                            // Se encontrou CNPJ, verificar se é um CNPJ de tomador
                            if (cnpjPrestador) {
                                const cnpjNormalized = normalizeCnpjCpf(cnpjPrestador);
                                if (TOMADOR_CNPJS.includes(cnpjNormalized)) {
                                    // Se for CNPJ de tomador, tentar encontrar outro CNPJ no XML
                                    cnpjPrestador = findAlternativeCnpj(xmlDoc, tagConfig.cnpj, cnpjNormalized);
                                }
                            }

                            const notaData = {
                                numero: numero || '',
                                cnpjPrestador: cnpjPrestador || '',
                                valorLiquido: valorLiquido ? parseFloat(normalizeCurrencyValue(valorLiquido)) : 0,
                                dataEmissao: dataEmissao || '',
                                dataEmissaoNormalized: normalizeDate(dataEmissao) || '',
                                codigoVerificacao: codigoVerificacao || '',
                                cnpjTomador: cnpjTomador || '',
                                filial: filial,
                                fileName: file.name,
                                type: "from_xml",
                                extractionMethod: "XML Parsing",
                                discrepancies: []
                            };

                            resolve([notaData]);
                        } catch (error) {
                            reject(error);
                        }
                    };

                    // Função auxiliar para buscar CNPJ em todo o texto do XML - NOVA FUNÇÃO
                    function findCnpjInXmlText(xmlText, cnpjToFind) {
                        // Verificar tanto o formato com pontuação quanto sem
                        const cnpjWithPunctuation = formatCnpjWithPunctuation(cnpjToFind);
                        return xmlText.includes(cnpjToFind) || xmlText.includes(cnpjWithPunctuation);
                    }

                    // Função para formatar CNPJ com pontuação - NOVA FUNÇÃO
                    function formatCnpjWithPunctuation(cnpj) {
                        if (!cnpj || cnpj.length !== 14) return cnpj;

                        return cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
                    }

                    reader.onerror = function () {
                        reject(new Error("Erro ao ler arquivo"));
                    };

                    reader.readAsText(file);
                });
            }

            // Encontrar CNPJ alternativo (não tomador)
            function findAlternativeCnpj(xmlDoc, tags, excludedCnpj) {
                for (const tag of tags) {
                    const elements = xmlDoc.getElementsByTagName(tag);
                    for (let i = 0; i < elements.length; i++) {
                        if (elements[i].textContent) {
                            const cnpj = elements[i].textContent;
                            const cnpjNormalized = normalizeCnpjCpf(cnpj);
                            if (cnpjNormalized && cnpjNormalized !== excludedCnpj && !TOMADOR_CNPJS.includes(cnpjNormalized)) {
                                return cnpj;
                            }
                        }
                    }
                }
                return null;
            }

            // Analisar arquivo PDF
            async function parsePDFFile(file) {
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();

                    reader.onload = async function (e) {
                        try {
                            const typedArray = new Uint8Array(e.target.result);

                            // Carregar o PDF
                            const loadingTask = pdfjsLib.getDocument(typedArray);
                            const pdf = await loadingTask.promise;

                            let fullText = '';

                            // Extrair texto de todas as páginas
                            for (let i = 1; i <= pdf.numPages; i++) {
                                const page = await pdf.getPage(i);
                                const textContent = await page.getTextContent();
                                const pageText = textContent.items.map(item => item.str).join(' ');
                                fullText += pageText + '\n';
                            }

                            // Extrair dados usando múltiplas estratégias
                            const extractedData = extractNFSEDataAdvanced(fullText, file.name);

                            const notaData = {
                                numero: extractedData.numero || '',
                                cnpjPrestador: extractedData.cnpjPrestador || '',
                                valorLiquido: extractedData.valorLiquido || 0,
                                dataEmissao: extractedData.dataEmissao || '',
                                dataEmissaoNormalized: normalizeDate(extractedData.dataEmissao) || '',
                                codigoVerificacao: extractedData.codigoVerificacao || '',
                                cnpjTomador: extractedData.cnpjTomador || '',
                                filial: extractedData.filial || '???',
                                fileName: file.name,
                                type: "from_pdf",
                                extractionMethod: extractedData.method || "PDF Text Extraction",
                                debugInfo: config.debugMode ? extractedData.debugInfo : null,
                                discrepancies: []
                            };

                            resolve([notaData]);
                        } catch (error) {
                            reject(error);
                        }
                    };

                    reader.onerror = function () {
                        reject(new Error("Erro ao ler arquivo PDF"));
                    };

                    reader.readAsArrayBuffer(file);
                });
            }

            // Extrair dados de NFS-e com múltiplas estratégias - ATUALIZADA para Ji-Paraná
            function extractNFSEDataAdvanced(text, fileName) {
                const debugInfo = [];
                const result = {
                    numero: null,
                    cnpjPrestador: null,
                    valorLiquido: null,
                    dataEmissao: null,
                    codigoVerificacao: null,
                    cnpjTomador: null,
                    filial: '???',
                    method: "Não identificado",
                    debugInfo: "",
                    fileName: fileName // Adicionar nome do arquivo ao resultado
                };

                // === NOVO: PRIMEIRO - Verificar se é Ji-Paraná e aplicar lógica específica ===
                const isJiparanaProcessed = processarJiparana(text, result, debugInfo);
                if (isJiparanaProcessed) {
                    // Se processou como Ji-Paraná, continuar com extração de outros campos
                    debugInfo.push('Processamento Ji-Paraná concluído, buscando outros campos...');
                }

                // PRIMEIRO: Extrair número da nota (com tratamento especial para Joinville)
                result.numero = extractAndNormalizeNotaNumber(text);
                if (result.numero) {
                    result.method = result.method !== "Não identificado" ? result.method : "Extração de número com tratamento de série";
                    debugInfo.push(`Número extraído: ${result.numero}`);
                }

                // Padrões específicos para Joinville - CNPJ do tomador
                const joinvilleTomadorPattern = /Nome:\s*([0-9]{2}\.[0-9]{3}\.[0-9]{3}\/[0-9]{4}-[0-9]{2})\s*CPF\/CNPJ:/i;
                const joinvilleTomadorMatch = text.match(joinvilleTomadorPattern);
                if (joinvilleTomadorMatch && joinvilleTomadorMatch[1]) {
                    result.cnpjTomador = joinvilleTomadorMatch[1].trim();
                    result.method = "Padrão Joinville - CNPJ Tomador";
                    debugInfo.push(`CNPJ Tomador (Joinville): ${result.cnpjTomador}`);
                }

                // Padrões específicos para Joinville - Data de emissão
                const joinvilleDataPatterns = [
                    /emitido em\s*([0-9]{2}\/[0-9]{2}\/[0-9]{4})/i,
                    /Data e Hora da Emissão\s*([0-9]{2}\/[0-9]{2}\/[0-9]{4})/i
                ];

                for (const pattern of joinvilleDataPatterns) {
                    const match = text.match(pattern);
                    if (match && match[1] && !result.dataEmissao) {
                        result.dataEmissao = match[1].trim();
                        result.method = "Padrão Joinville - Data de Emissão";
                        debugInfo.push(`Data de emissão (Joinville): ${result.dataEmissao}`);
                        break;
                    }
                }

                // PADRÕES ESPECÍFICOS PARA BARUERI - VALOR LÍQUIDO
                const barueriValorPattern = /VALOR TOTAL DA NOTA\s*([0-9.,]+)\s*Fatura Nº/i;
                const barueriValorMatch = text.match(barueriValorPattern);
                if (barueriValorMatch && barueriValorMatch[1]) {
                    result.valorLiquido = barueriValorMatch[1].trim();
                    result.method = "Padrão Barueri - Valor Total da Nota";
                    debugInfo.push(`Valor líquido (Barueri): ${result.valorLiquido}`);
                }

                // PADRÕES ESPECÍFICOS PARA CURITIBA - VALOR LÍQUIDO
                const curitibaValorPattern = /VALOR TOTAL DO SERVIÇO:\s*([0-9.,]+)\s*Código da Atividade/i;
                const curitibaValorMatch = text.match(curitibaValorPattern);
                if (curitibaValorMatch && curitibaValorMatch[1]) {
                    result.valorLiquido = curitibaValorMatch[1].trim();
                    result.method = "Padrão Curitiba - Valor Total do Serviço";
                    debugInfo.push(`Valor líquido (Curitiba): ${result.valorLiquido}`);
                }

                // Padrões específicos para códigos de autenticidade - MELHORADOS
                const codigoPatterns = [
                    // Padrão específico para Barueri
                    { regex: /C[óo]digo Autenticidade[\s:]*([A-Z0-9.-]+)/i, key: 'codigoVerificacao', method: 'Padrão Código Autenticidade (Barueri)' },
                    { regex: /C[óo]digo de Autenticidade[\s:]*([A-Z0-9.-]+)/i, key: 'codigoVerificacao', method: 'Padrão Código de Autenticidade' },
                    { regex: /C[óo]digo Autenticidade[\s:]*([A-Z0-9.-]+)/i, key: 'codigoVerificacao', method: 'Padrão Código Autenticidade' },
                    { regex: /C[óo]digo de Verifica[çc][aã]o[\s:]*([A-Z0-9-]+)/i, key: 'codigoVerificacao', method: 'Padrão Código de Verificação' },
                    { regex: /C[óo]d\. de Verifica[çc][aã]o[\s:]*([A-Z0-9-]+)/i, key: 'codigoVerificacao', method: 'Padrão Cód. de Verificação' },
                    { regex: /Verifica[çc][aã]o[\s:]*([A-Z0-9-]+)/i, key: 'codigoVerificacao', method: 'Padrão Verificação' },
                    { regex: /Identificador[\s:]*([A-Z0-9-]+)/i, key: 'codigoVerificacao', method: 'Padrão Identificador' },
                    { regex: /Chave de Acesso da NFS-e[\s:]*([0-9]{44})/i, key: 'codigoVerificacao', method: 'Padrão Chave de Acesso' }
                ];

                // Padrões para CNPJ - MELHORADOS
                const cnpjPatterns = [
                    // Padrões para CNPJ do prestador
                    { regex: /Prestador[^]*?CNPJ[^]*?([0-9]{2}\.[0-9]{3}\.[0-9]{3}\/[0-9]{4}-[0-9]{2})/i, key: 'cnpjPrestador', method: 'Padrão Prestador CNPJ' },
                    { regex: /CNPJ\/CPF[\s:]*([0-9.\/-]+)/i, key: 'cnpjPrestador', method: 'Padrão CNPJ/CPF' },
                    { regex: /CNPJ[\s:]*([0-9.\/-]+)/i, key: 'cnpjPrestador', method: 'Padrão CNPJ' },

                    // Padrões para CNPJ do tomador
                    { regex: /Tomador[^]*?CNPJ[^]*?([0-9]{2}\.[0-9]{3}\.[0-9]{3}\/[0-9]{4}-[0-9]{2})/i, key: 'cnpjTomador', method: 'Padrão Tomador CNPJ' },
                    { regex: /Tomador.*CNPJ[\s:]*([0-9.\/-]+)/i, key: 'cnpjTomador', method: 'Padrão Tomador CNPJ' },
                    { regex: /CNPJ.*Tomador[\s:]*([0-9.\/-]+)/i, key: 'cnpjTomador', method: 'Padrão CNPJ Tomador' }
                ];

                // Padrões para valores - MELHORADOS para todos os municípios
                const valorPatterns = [
                    // Padrões específicos já aplicados acima (Barueri e Curitiba)
                    // Padrões genéricos
                    { regex: /Valor\s*L[ií]quido\s*da\s*NFS-e[\s:]*R\$\s*([0-9,.]+\d+)/i, key: 'valorLiquido', method: 'Padrão Valor Líquido da NFS-e' },
                    { regex: /Valor\s*L[ií]quido\s*da\s*NFS-e[\s:]*([0-9,.]+\d+)/i, key: 'valorLiquido', method: 'Padrão Valor Líquido da NFS-e (sem R$)' },
                    { regex: /Valor líquido[\s:]*R\$\s*([0-9,.]+\d+)/i, key: 'valorLiquido', method: 'Padrão Valor líquido' },
                    { regex: /VALOR TOTAL DA NOTA\s*=\s*R\$\s*([0-9,.]+\d+)/i, key: 'valorLiquido', method: 'Padrão VALOR TOTAL' },
                    // Padrão específico para Joinville - mais flexível
                    { regex: /Valor\s*L[ií]quido[^]*?([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2})/i, key: 'valorLiquido', method: 'Padrão Joinville - Valor Líquido' }
                ];

                // Padrões para datas - MELHORADOS
                const dataPatterns = [
                    { regex: /Data de Emissão[\s:]*([0-9]{2}\/[0-9]{2}\/[0-9]{4})/i, key: 'dataEmissao', method: 'Padrão Data de Emissão' },
                    { regex: /Data[\s:]*([0-9]{2}\/[0-9]{2}\/[0-9]{4})/i, key: 'dataEmissao', method: 'Padrão Data' },
                    // Padrões mais genéricos para datas
                    { regex: /([0-9]{2}\/[0-9]{2}\/[0-9]{4})/g, key: 'dataEmissao', method: 'Padrão Genérico Data' }
                ];

                  // === NOVO: Verificação específica para NFS-e MEI ===
                const isMEIProcessed = processarNFSEmei(text, result, debugInfo);
                if (isMEIProcessed) {
                    // Se processou como MEI, pula a lógica normal de código de verificação
                } else {
                    // Continua com a lógica normal...

                    // === MODIFICADO: Nova lógica de prioridade para Código de Verificação com validação ===
                    // PRIMEIRO: Buscar por Código de Verificação (padrões prioritários)
                    let codigoVerificacaoEncontrado = false;
                    for (const pattern of codigoVerificacaoPriorityPatterns) {
                        const match = text.match(pattern.regex);
                        if (match && match[1] && isValidCodigoVerificacao(match[1])) {
                            result.codigoVerificacao = match[1].trim();
                            result.method = pattern.method;
                            debugInfo.push(`Código de Verificação (prioritário) encontrado via ${pattern.method}: ${match[1].trim()}`);
                            codigoVerificacaoEncontrado = true;
                            break; // Para no primeiro padrão prioritário encontrado
                        }
                    }

                    // SEGUNDO: Se não encontrou Código de Verificação, buscar por Chave de Acesso
                    if (!codigoVerificacaoEncontrado) {
                        for (const pattern of chaveAcessoPatterns) {
                            const match = text.match(pattern.regex);
                            if (match && match[1] && isValidCodigoVerificacao(match[1])) {
                                result.codigoVerificacao = match[1].trim();
                                result.method = pattern.method;
                                debugInfo.push(`Chave de Acesso (secundária) encontrada via ${pattern.method}: ${match[1].trim()}`);
                                break; // Para no primeiro padrão de chave de acesso encontrado
                            }
                        }
                    }
                }

                // TERCEIRO: Aplicar outros padrões (CNPJ, valor, data)
                const outrosPatterns = [
                    ...cnpjPatterns,
                    ...valorPatterns,
                    ...dataPatterns
                ];

                for (const pattern of outrosPatterns) {
                    const match = text.match(pattern.regex);
                    if (match && match[1] && !result[pattern.key]) {
                        result[pattern.key] = match[1].trim();
                        result.method = pattern.method;
                        debugInfo.push(`${pattern.key} encontrado via ${pattern.method}: ${match[1].trim()}`);
                    }
                }

                // Se não encontrou o número pelos padrões normais, tentar extração especial
                if (!result.numero) {
                    // Tentar encontrar padrão Joinville específico: "00000537310 / A1"
                    const joinvilleNumeroPattern = /(\d{10,})\s*\/\s*[A-Za-z0-9]+/;
                    const joinvilleNumeroMatch = text.match(joinvilleNumeroPattern);
                    if (joinvilleNumeroMatch && joinvilleNumeroMatch[1]) {
                        result.numero = removeLeadingZeros(joinvilleNumeroMatch[1].trim());
                        result.method = "Padrão Joinville - Número";
                        debugInfo.push(`Número encontrado via Padrão Joinville: ${result.numero}`);
                    } else {
                        // Tentar outros padrões genéricos
                        const numeroMatch = text.match(/(?:NFS-e|Nota)[\s\\n]*([0-9]+)/i);
                        if (numeroMatch && numeroMatch[1]) {
                            result.numero = removeLeadingZeros(numeroMatch[1].trim());
                            result.method = "Regex NFS-e/Nota";
                            debugInfo.push(`Número encontrado via Regex NFS-e/Nota: ${result.numero}`);
                        }
                    }
                }

                // Determinar a filial com mais informações - MELHORADO para todos os municípios
                result.filial = determinarFilial(result.cnpjTomador, result.cnpjPrestador, fileName);
                debugInfo.push(`Filial identificada: ${result.filial} (Tomador: ${result.cnpjTomador}, Prestador: ${result.cnpjPrestador})`);

                // Limpar e formatar os valores
                if (result.valorLiquido) {
                    result.valorLiquido = normalizeCurrencyValue(result.valorLiquido);
                }

                if (result.cnpjPrestador) {
                    result.cnpjPrestador = normalizeCnpjCpf(result.cnpjPrestador);
                }

                if (result.cnpjTomador) {
                    result.cnpjTomador = normalizeCnpjCpf(result.cnpjTomador);
                }

                // Adicionar informações de debug
                if (config.debugMode) {
                    result.debugInfo = `Arquivo: ${fileName}\nEstratégias aplicadas:\n${debugInfo.join('\n')}\n\nTexto extraído (primeiros 3000 caracteres):\n${text.substring(0, 3000)}...`;
                }

                return result;
            }

            // Encontrar valor em XML com múltiplas tags possíveis
            function findXmlValue(xmlDoc, tags) {
                for (const tag of tags) {
                    const elements = xmlDoc.getElementsByTagName(tag);
                    if (elements.length > 0 && elements[0].textContent) {
                        return elements[0].textContent;
                    }
                }
                return null;
            }

            // Processar arquivo de planilha
            function processPlanilhaFile() {
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();

                    reader.onload = function (e) {
                        try {
                            const data = e.target.result;
                            let parsedData;

                            if (planilhaFile.name.endsWith('.csv')) {
                                parsedData = Papa.parse(data, {
                                    header: true,
                                    skipEmptyLines: true,
                                    dynamicTyping: true
                                });

                                if (parsedData.errors.length > 0) {
                                    console.warn('Erros ao analisar CSV:', parsedData.errors);
                                }
                            } else if (planilhaFile.name.endsWith('.xlsx') || planilhaFile.name.endsWith('.xls')) {
                                const workbook = XLSX.read(data, { type: 'binary' });
                                const firstSheet = workbook.SheetNames[0];
                                const worksheet = workbook.Sheets[firstSheet];
                                parsedData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                                // Converter para objeto com cabeçalhos
                                const headers = parsedData[0];
                                const rows = parsedData.slice(1);

                                parsedData = {
                                    data: rows.map(row => {
                                        const obj = {};
                                        headers.forEach((header, i) => {
                                            obj[header] = row[i];
                                        });
                                        return obj;
                                    }),
                                    errors: []
                                };
                            }

                            // Converter dados da planilha para o formato padrão usando o mapeamento
                            planilhaData = parsedData.data.map(item => {
                                // Usar o mapeamento de colunas para extrair os valores
                                const numero = columnMapping.numero ? item[columnMapping.numero] : '';
                                const cnpjPrestador = columnMapping.cnpj ? item[columnMapping.cnpj] : '';
                                const valorLiquido = columnMapping.valor ? item[columnMapping.valor] : 0;
                                const dataEmissao = columnMapping.data ? item[columnMapping.data] : '';
                                const codigoVerificacao = columnMapping.codigo ? item[columnMapping.codigo] : '';
                                const filial = columnMapping.filial ? item[columnMapping.filial] : '';

                                return {
                                    numero: numero ? numero.toString() : '',
                                    numeroNormalized: numero ? removeLeadingZeros(numero.toString()) : '',
                                    cnpjPrestador: cnpjPrestador ? cnpjPrestador.toString() : '',
                                    cnpjNormalized: cnpjPrestador ? normalizeCnpjCpf(cnpjPrestador.toString()) : '',
                                    valorLiquido: parseFloat(normalizeCurrencyValue(valorLiquido)) || 0,
                                    dataEmissao: dataEmissao,
                                    dataEmissaoNormalized: dataEmissao ? normalizeDate(dataEmissao) : '',
                                    codigoVerificacao: codigoVerificacao ? codigoVerificacao.toString() : '',
                                    filial: filial || '???',
                                    type: "from_planilha",
                                    discrepancies: []
                                };
                            }).filter(item => item.numero); // Filtrar itens sem número

                            resolve();
                        } catch (error) {
                            reject(error);
                        }
                    };

                    if (planilhaFile.name.endsWith('.csv')) {
                        reader.readAsText(planilhaFile);
                    } else {
                        reader.readAsBinaryString(planilhaFile);
                    }
                });
            }

            // Comparar dados
            function compareData() {
                processedData = [];

                // Para cada nota da prefeitura, buscar correspondência na planilha
                prefeituraData.forEach(notaPrefeitura => {
                    const matchingNota = findMatchingNota(notaPrefeitura, planilhaData);

                    if (matchingNota) {
                        // Verificar se há divergências
                        const discrepancies = checkDiscrepancies(notaPrefeitura, matchingNota);

                        if (discrepancies.length > 0) {
                            processedData.push({
                                ...notaPrefeitura,
                                type: "mismatch",
                                discrepancies: discrepancies,
                                planilhaData: matchingNota
                            });
                        } else {
                            processedData.push({
                                ...notaPrefeitura,
                                type: "match",
                                discrepancies: [],
                                planilhaData: matchingNota
                            });
                        }
                    } else {
                        // Nota não encontrada na planilha
                        processedData.push({
                            ...notaPrefeitura,
                            type: "missing",
                            discrepancies: ["Nota não encontrada na planilha"],
                            planilhaData: null
                        });
                    }
                });

                // Verificar se há notas na planilha que não estão nos arquivos da prefeitura
                planilhaData.forEach(notaPlanilha => {
                    const found = prefeituraData.some(notaPrefeitura =>
                        (notaPrefeitura.numeroNormalized || removeLeadingZeros(notaPrefeitura.numero)) === notaPlanilha.numeroNormalized
                    );

                    if (!found && notaPlanilha.numero) {
                        processedData.push({
                            ...notaPlanilha,
                            type: "missing_prefeitura",
                            discrepancies: ["Nota não encontrada nos arquivos da prefeitura"],
                            fileName: "Planilha",
                            fileType: "Planilha"
                        });
                    }
                });

                // Atualizar estatísticas
                updateStats();

                // Renderizar resultados
                renderResults();
            }

            // Encontrar nota correspondente
            function findMatchingNota(notaPrefeitura, planilhaData) {
                const numeroPrefeitura = notaPrefeitura.numeroNormalized || removeLeadingZeros(notaPrefeitura.numero);

                for (const notaPlanilha of planilhaData) {
                    // Tentar encontrar por número (ignorando zeros à esquerda)
                    if (notaPlanilha.numeroNormalized && numeroPrefeitura && notaPlanilha.numeroNormalized === numeroPrefeitura) {
                        return notaPlanilha;
                    }

                    // Se não encontrar por número, tentar por código de verificação
                    if (notaPlanilha.codigoVerificacao && notaPrefeitura.codigoVerificacao &&
                        notaPlanilha.codigoVerificacao === notaPrefeitura.codigoVerificacao) {
                        return notaPlanilha;
                    }

                    // Se não encontrar por código, tentar por CNPJ + Valor + Data (como fallback)
                    if (notaPlanilha.cnpjNormalized && notaPrefeitura.cnpjNormalized &&
                        notaPlanilha.cnpjNormalized === notaPrefeitura.cnpjNormalized &&
                        Math.abs(notaPlanilha.valorLiquido - notaPrefeitura.valorLiquido) < (config.tolerance || 0.1) &&
                        notaPlanilha.dataEmissaoNormalized === notaPrefeitura.dataEmissaoNormalized) {
                        return notaPlanilha;
                    }
                }
                return null;
            }

            // Verificar divergências
            function checkDiscrepancies(notaPrefeitura, notaPlanilha) {
                const discrepancies = [];
                const tolerance = config.tolerance || 0.1;

                // Comparar valor
                if (Math.abs(notaPrefeitura.valorLiquido - notaPlanilha.valorLiquido) > tolerance) {
                    discrepancies.push(`Valor líquido divergente: ${notaPrefeitura.fileType}=R$ ${notaPrefeitura.valorLiquido.toFixed(2)}, Planilha=R$ ${notaPlanilha.valorLiquido.toFixed(2)}`);
                }

                // Comparar CNPJ do prestador
                if (notaPrefeitura.cnpjNormalized && notaPlanilha.cnpjNormalized &&
                    notaPrefeitura.cnpjNormalized !== notaPlanilha.cnpjNormalized) {
                    discrepancies.push(`CNPJ do Prestador divergente: ${notaPrefeitura.fileType}=${notaPrefeitura.cnpjPrestador}, Planilha=${notaPlanilha.cnpjPrestador}`);
                }

                // Comparar data de emissão (usando as datas normalizadas)
                if (notaPrefeitura.dataEmissaoNormalized && notaPlanilha.dataEmissaoNormalized &&
                    notaPrefeitura.dataEmissaoNormalized !== notaPlanilha.dataEmissaoNormalized) {
                    discrepancies.push(`Data de emissão divergente: ${notaPrefeitura.fileType}=${notaPrefeitura.dataEmissao} → ${notaPrefeitura.dataEmissaoNormalized}, Planilha=${notaPlanilha.dataEmissao} → ${notaPlanilha.dataEmissaoNormalized}`);
                }

                // Comparar filial (se disponível na planilha)
                if (notaPlanilha.filial && notaPlanilha.filial !== '???' &&
                    notaPrefeitura.filial && notaPrefeitura.filial !== '???' &&
                    notaPlanilha.filial !== notaPrefeitura.filial) {
                    discrepancies.push(`Filial divergente: ${notaPrefeitura.fileType}=${notaPrefeitura.filial}, Planilha=${notaPlanilha.filial}`);
                }

                return discrepancies;
            }

            // Atualizar estatísticas
            function updateStats() {
                const matches = processedData.filter(r => r.type === 'match').length;
                const mismatches = processedData.filter(r => r.type === 'mismatch').length;
                const missing = processedData.filter(r => r.type === 'missing' || r.type === 'missing_prefeitura').length;

                statsMatch.textContent = matches;
                statsMismatch.textContent = mismatches;
                statsMissing.textContent = missing;
                statsTotal.textContent = processedData.length;
                resultsCount.textContent = `${processedData.length} notas`;
            }

            // Renderizar resultados
            function renderResults() {
                resultsContainer.innerHTML = '';

                if (processedData.length === 0) {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td colspan="8" class="text-center text-muted py-4">
                            Nenhum resultado encontrado
                        </td>
                    `;
                    resultsContainer.appendChild(row);
                    return;
                }

                processedData.forEach(item => {
                    let statusClass, statusText, source;

                    if (item.type === 'match') {
                        statusClass = 'status-match';
                        statusText = 'OK';
                        source = item.fileType === 'Planilha' ? 'planilha' : 'prefeitura';
                    } else if (item.type === 'mismatch') {
                        statusClass = 'status-mismatch';
                        statusText = 'Divergência';
                        source = item.fileType === 'Planilha' ? 'planilha' : 'prefeitura';
                    } else if (item.type === 'missing_prefeitura') {
                        statusClass = 'status-missing';
                        statusText = 'Faltante (Prefeitura)';
                        source = 'planilha';
                    } else {
                        statusClass = 'status-missing';
                        statusText = 'Faltante (Planilha)';
                        source = 'prefeitura';
                    }

                    const row = document.createElement('tr');
                    row.setAttribute('data-status', item.type === 'match' ? 'match' :
                        item.type === 'mismatch' ? 'mismatch' : 'missing');
                    row.setAttribute('data-source', source);

                    row.innerHTML = `
                        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                        <td>${item.numero}</td>
                        <td>${item.cnpjPrestador}</td>
                        <td>R$ ${item.valorLiquido.toFixed(2)}</td>
                        <td>${item.dataEmissaoNormalized || item.dataEmissao}</td>
                        <td><span class="filial-badge">${item.filial || 'N/A'}</span></td>
                        <td>${item.fileType || 'N/A'}</td>
                        <td>
                            <button class="btn btn-sm btn-outline-primary detail-btn" data-id="${item.numero}">
                                <i class="fas fa-search"></i>
                            </button>
                        </td>
                    `;

                    resultsContainer.appendChild(row);
                });

                // Adicionar event listeners aos botões de detalhes
                document.querySelectorAll('.detail-btn').forEach(btn => {
                    btn.addEventListener('click', function () {
                        const id = this.getAttribute('data-id');
                        showDetail(id);
                    });
                });

                // Aplicar filtro atual
                applyFilter();
            }

            // Mostrar detalhes
            function showDetail(id) {
                const item = processedData.find(i => i.numero === id);
                if (!item) return;

                let statusClass, statusText;

                if (item.type === 'match') {
                    statusClass = 'status-match';
                    statusText = 'Conferência OK';
                } else if (item.type === 'mismatch') {
                    statusClass = 'status-mismatch';
                    statusText = 'Divergências encontradas';
                } else if (item.type === 'missing_prefeitura') {
                    statusClass = 'status-missing';
                    statusText = 'Nota faltante na prefeitura';
                } else {
                    statusClass = 'status-missing';
                    statusText = 'Nota faltante na planilha';
                }

                document.getElementById('detailNumber').textContent = item.numero;
                document.getElementById('detailStatus').innerHTML = `<span class="status-badge ${statusClass}">${statusText}</span>`;
                document.getElementById('detailPrestador').textContent = item.cnpjPrestador;
                document.getElementById('detailValor').textContent = `R$ ${item.valorLiquido.toFixed(2)}`;
                document.getElementById('detailDataOriginal').textContent = item.dataEmissao;
                document.getElementById('detailDataNormalized').textContent = item.dataEmissaoNormalized;
                document.getElementById('detailCodigoVerificacao').textContent = item.codigoVerificacao;
                document.getElementById('detailFilial').innerHTML = `<span class="filial-badge">${item.filial || '???'}</span>`;
                document.getElementById('detailTipoArquivo').textContent = item.fileType || 'N/A';
                document.getElementById('detailExtractionMethod').textContent = item.extractionMethod || 'N/A';

                if (item.discrepancies && item.discrepancies.length > 0) {
                    document.getElementById('detailDiscrepanciesRow').style.display = 'flex';
                    document.getElementById('detailDiscrepancies').innerHTML = item.discrepancies.map(d =>
                        `<div class="difference mb-1"><i class="fas fa-exclamation-circle me-1"></i>${d}</div>`
                    ).join('');
                } else {
                    document.getElementById('detailDiscrepanciesRow').style.display = 'none';
                }

                // Mostrar informações de debug se disponíveis
                if (config.debugMode && item.debugInfo) {
                    document.getElementById('debugText').textContent = item.debugInfo;
                    document.getElementById('debugContent').style.display = 'block';
                } else {
                    document.getElementById('debugContent').style.display = 'none';
                }

                detailView.style.display = 'block';
                detailView.scrollIntoView({ behavior: 'smooth' });
            }
        });